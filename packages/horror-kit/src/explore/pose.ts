// Where the player stands (spec exploration): room, feet x, the way the camera faces, and the gait of the last step.
import type { Facing, Gait } from '../actor/side-walker.ts';
import { roomAt, type AreaMap } from './area-map.ts';

export const GAITS: readonly Gait[] = ['still', 'walk', 'run'];

export interface Pose {
  room: string;
  x: number;
  facing: Facing;
  gait: Gait;
}

/** A well-formed pose object (field types only; `poseProblem` checks it against a map). */
export function isPose(value: unknown): value is Pose {
  if (value === null || typeof value !== 'object') return false;
  const v = value as Record<string, unknown>;
  return (
    typeof v['room'] === 'string' &&
    typeof v['x'] === 'number' &&
    Number.isFinite(v['x']) &&
    (v['facing'] === 'left' || v['facing'] === 'right') &&
    typeof v['gait'] === 'string' &&
    (GAITS as readonly string[]).includes(v['gait'])
  );
}

/** Why the pose can't be in this area, or null: the room must be walkable and x inside its walk span. */
export function poseProblem(pose: Pose, map: AreaMap): string | null {
  const room = map.rooms.get(pose.room);
  if (!room) return `no room "${pose.room}" in ${map.areaId}`;
  if (!room.walkable) return `room "${pose.room}" can't be walked yet`;
  const span = map.runs[room.run]?.span;
  if (!span || pose.x < span[0] || pose.x > span[1]) return `x ${pose.x} is outside the walk span of "${pose.room}" (${span?.[0] ?? 0}-${span?.[1] ?? 0})`;
  const under = roomAt(map, room.run, pose.x);
  if (under !== pose.room) return `x ${pose.x} is in "${under}", not "${pose.room}"`;
  return null;
}

export function samePose(a: Pose | null, b: Pose | null): boolean {
  if (a === null || b === null) return a === b;
  return a.room === b.room && a.x === b.x && a.facing === b.facing && a.gait === b.gait;
}
