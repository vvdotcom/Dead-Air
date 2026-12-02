// The road event deck: uniform draws without replacement from the eligible events (Req 7.1).
import { intBelow, type RngAlgorithm } from '../core/rng.ts';
import type { KitData, Rider, RoadEvent } from '../data/types.ts';
import { ridersAlong } from '../run/lookup.ts';
import type { RunState } from '../run/state.ts';
import { requirementMet } from './requirements.ts';

/** The horrors a road event brings: its omen and every `standoff:<id>@<where>` outcome. */
export function eventHorrors(event: RoadEvent): string[] {
  const ids = new Set<string>(event.omen !== undefined ? [event.omen] : []);
  for (const o of event.options) {
    for (const out of [o.success, o.fail]) if (typeof out === 'string' && out.startsWith('standoff:')) ids.add(out.slice(9).split('@')[0] ?? '');
  }
  ids.delete('');
  return [...ids];
}

/**
 * Events with at least one option whose requirement holds now, in data order. An event that brings an exorcised
 * horror is never drawn again (spec finishers C: never fought or filmed again).
 */
export function eligibleEvents(state: RunState, data: KitData): RoadEvent[] {
  return data.events.roadEvents.filter(
    (e) => !eventHorrors(e).some((id) => state.exorcised.includes(id)) && e.options.some((o) => requirementMet(o.requires, state, data).met),
  );
}

/** Partial Fisher–Yates over `ids`: the first `n` (or all, if fewer) in a uniformly random order. */
export function drawEvents(alg: RngAlgorithm, rngState: number, ids: readonly string[], n: number): { ids: string[]; rngState: number } {
  const pool = [...ids];
  const count = Math.max(0, Math.min(n, pool.length));
  let s = rngState;
  for (let i = 0; i < count; i++) {
    const step = intBelow(alg, s, pool.length - i);
    s = step.state;
    const j = i + step.value;
    const tmp = pool[i] as string;
    pool[i] = pool[j] as string;
    pool[j] = tmp;
  }
  return { ids: pool.slice(0, count), rngState: s };
}

/** The road entry of the areas file (the one that has `eventsPerDrive`). */
export function roadEntry(data: KitData): { index: number; eventsPerDrive: number } | null {
  const index = data.area.areas.findIndex((a) => a.eventsPerDrive !== undefined);
  const area = data.area.areas[index];
  return area?.eventsPerDrive === undefined ? null : { index, eventsPerDrive: area.eventsPerDrive };
}

/** A rider with you who knows the road (`skill.road.foresee`), or null. */
export function roadSeer(state: RunState, data: KitData): Rider | null {
  return ridersAlong(state, data).find((r) => r.skill.road?.foresee === true) ?? null;
}

/**
 * Tonight's road events as the drive would draw them if it started now: the same eligible events, the same draw from
 * the run's current RNG state (`pickCall` draws nothing before the deck). Nothing changes; empty when there is no road.
 */
export function previewRoad(state: RunState, data: KitData, alg: RngAlgorithm): RoadEvent[] {
  const road = roadEntry(data);
  if (!road || road.eventsPerDrive === 0 || state.drive !== null) return [];
  const eligible = eligibleEvents(state, data).map((e) => e.id);
  const ids = drawEvents(alg, state.rngState, eligible, road.eventsPerDrive).ids;
  return ids.map((id) => data.events.roadEvents.find((e) => e.id === id)).filter((e): e is RoadEvent => e !== undefined);
}
