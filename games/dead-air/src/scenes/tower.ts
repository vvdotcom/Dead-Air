// The tower (spec tower, docs/TOWER_DESIGN.md; the human, 11 Nov 2026): which floors the elevator serves, which are
// cleared, how far up the panel lets you go. Pure: reads the run state and the data.
import type { KitData, RunState } from 'horror-kit';
import gameData from '../../data/game.json';

export const TOWER = gameData.towerView;
export type Floor = { n: number; room: string };
export const FLOORS: readonly Floor[] = TOWER.elevator.floors;

/** The horror is dead, captured or freed: gone tonight, or exorcised for good. */
export function horrorGone(state: RunState, entity: string): boolean {
  return state.exorcised.includes(entity) || state.lesser.tonight[entity]?.outcome === 'gone';
}

/** The horrors placed in a room that fight (`placements[].fight`). */
export function roomHorrors(data: KitData, areaId: string, room: string): string[] {
  const area = data.area.areas.find((a) => a.id === areaId);
  return (area?.placements ?? []).filter((p) => p.room === room && p.fight !== undefined).map((p) => p.entity);
}

/** A floor is cleared when every horror placed on it is gone. */
export function floorCleared(state: RunState, data: KitData, areaId: string, room: string): boolean {
  return roomHorrors(data, areaId, room).every((e) => horrorGone(state, e));
}

/** The highest floor the panel serves: every cleared floor, and the first one not cleared (never past it). */
export function topFloor(state: RunState, data: KitData, areaId: string): number {
  let top = FLOORS[0]?.n ?? 1;
  for (const f of FLOORS) {
    top = f.n;
    if (!floorCleared(state, data, areaId, f.room)) break;
  }
  return top;
}

/** What a button reads: the floor you are on, cleared, the next one, or dark. */
export type ButtonState = 'here' | 'cleared' | 'next' | 'dark';

export function buttonState(n: number, here: string | null, state: RunState, data: KitData, areaId: string): ButtonState {
  const f = FLOORS.find((x) => x.n === n);
  if (!f || n > topFloor(state, data, areaId)) return 'dark';
  if (f.room === here) return 'here';
  return floorCleared(state, data, areaId, f.room) ? 'cleared' : 'next';
}

/**
 * The rooms gone quiet (the human, 12 Nov 2026): a horror whose tape was sold takes its floor's dying lights and
 * scares with it.
 */
export function quietRooms(state: RunState, data: KitData, areaId: string): Set<string> {
  const area = data.area.areas.find((a) => a.id === areaId);
  const sold = state.tapesSold ?? [];
  return new Set((area?.placements ?? []).filter((p) => sold.includes(p.entity)).map((p) => p.room));
}

export type SlotState = 'onTape' | 'sold' | 'played' | 'none';

/** What a slot of the shelf holds: its tape, carried or in the stash; the empty place a sold or played one left. */
export function slotState(state: RunState, data: KitData, entity: string): SlotState {
  const tape = data.entity.entities.find((e) => e.id === entity)?.combat?.cursedTape;
  if (!tape) return 'none';
  if ((state.inventory[tape] ?? 0) > 0 || state.stash.some((p) => p.item === tape)) return 'onTape';
  if ((state.tapesSold ?? []).includes(entity)) return 'sold';
  return (state.tapesPlayed ?? []).includes(entity) ? 'played' : 'none';
}
