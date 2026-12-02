// The viewfinder rectangle (spec exploration, design 4.3): what the camera films, from the lens in the facing
// direction, clipped to the current room (you can't film through walls). Allocation-free: callers pass the outputs.
import type { Facing } from '../actor/side-walker.ts';
import { intersects } from '../tape/geometry.ts';
import { presentAt, tapeState } from '../tape/objects.ts';
import type { Rect, SceneObject } from '../tape/types.ts';

export interface Point {
  x: number;
  y: number;
}

export type MutableRect = [x: number, y: number, w: number, h: number];

export interface ViewfinderSize {
  width: number;
  height: number;
}

export function newPoint(): Point {
  return { x: 0, y: 0 };
}

export function newRect(): MutableRect {
  return [0, 0, 0, 0];
}

/** The lens from the feet: `lens` [dx, dy] is in the sheet's facing and mirrored for the other facing. */
export function lensPoint(x: number, floor: number, facing: Facing, lens: readonly number[], sheetFacing: Facing, out: Point): Point {
  const dx = lens[0] ?? 0;
  out.x = Math.round(x + (facing === sheetFacing ? dx : -dx));
  out.y = Math.round(floor + (lens[1] ?? 0));
  return out;
}

/**
 * The rectangle filmed: `width` px from the lens in the facing direction, `height` px centred on the lens, clipped
 * to `room`. An empty intersection gives width or height 0.
 */
export function viewfinderRect(lens: Point, facing: Facing, room: Rect, size: ViewfinderSize, out: MutableRect): MutableRect {
  const x0 = facing === 'right' ? lens.x : lens.x - size.width;
  const y0 = lens.y - Math.floor(size.height / 2);
  const left = Math.max(x0, room[0]);
  const top = Math.max(y0, room[1]);
  const right = Math.min(x0 + size.width, room[0] + room[2]);
  const bottom = Math.min(y0 + size.height, room[1] + room[3]);
  out[0] = left;
  out[1] = top;
  out[2] = Math.max(0, right - left);
  out[3] = Math.max(0, bottom - top);
  return out;
}

/**
 * The viewfinder brackets on screen (the human, 10 Nov 2026: a fixed size, not one that shrinks at the walls): `size`
 * px in front of the lens, never resized. Vertically it sits inside the room when the room is tall enough (else it is
 * centred on the room); horizontally it is shifted, not cut, to stay on `screen`. What is filmed is still
 * viewfinderRect (clipped to the room); this is only where the corners are drawn.
 */
export function viewfinderFrame(lens: Point, facing: Facing, room: Rect, size: ViewfinderSize, screen: Rect, out: MutableRect): MutableRect {
  const w = Math.min(size.width, screen[2]);
  const h = Math.min(size.height, screen[3]);
  let x = facing === 'right' ? lens.x : lens.x - w;
  let y = lens.y - Math.floor(h / 2);
  if (h <= room[3]) y = Math.min(Math.max(y, room[1]), room[1] + room[3] - h);
  else y = room[1] + Math.floor((room[3] - h) / 2);
  x = Math.min(Math.max(x, screen[0]), screen[0] + screen[2] - w);
  y = Math.min(Math.max(y, screen[1]), screen[1] + screen[3] - h);
  out[0] = x;
  out[1] = y;
  out[2] = w;
  out[3] = h;
  return out;
}

/**
 * The `of` ids of entities inside the rectangle at game time `t`, once each, in object order. Entities invisible live
 * count: the camera sees what is there. Writes `out` (cleared first) and returns it.
 */
export function framedEntities(objects: readonly SceneObject[], rect: Rect, t: number, out: string[]): string[] {
  out.length = 0;
  if (rect[2] <= 0 || rect[3] <= 0) return out;
  for (const obj of objects) {
    if (!obj.entity || obj.bounds === null || tapeState(obj) === null || !presentAt(obj, t)) continue;
    if (!intersects(obj.bounds, rect) || out.includes(obj.of)) continue;
    out.push(obj.of);
  }
  return out;
}
