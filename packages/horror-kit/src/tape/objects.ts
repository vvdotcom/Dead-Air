// Dual-state objects: what the player sees live and what the tape shows (Req 1).
import type { Area, Interactable } from '../data/types.ts';
import { circleBounds, isRect, union } from './geometry.ts';
import type { ObjectState, Rect, SceneObject, ViewObject } from './types.ts';

/** A data state as an ObjectState: a string is a description, an object is copied, anything else becomes text. */
export function toState(value: unknown): ObjectState {
  if (typeof value === 'string') return { text: value };
  if (value !== null && typeof value === 'object' && !Array.isArray(value)) return JSON.parse(JSON.stringify(value)) as ObjectState;
  return { text: JSON.stringify(value) ?? '' };
}

function rectsIn(state: unknown): Rect[] {
  if (state === null || typeof state !== 'object') return [];
  const rects = (state as { rects?: unknown }).rects;
  return Array.isArray(rects) ? rects.filter(isRect) : [];
}

/** Bounds from `rect`, else `circle`, else the union of the live and tape `rects`, else null. */
export function boundsOf(it: Interactable): Rect | null {
  if (isRect(it.rect)) return it.rect;
  if (Array.isArray(it.circle)) {
    const c = circleBounds(it.circle);
    if (c) return c;
  }
  return union([...rectsIn(it.live), ...rectsIn(it.tape)]);
}

/** One interactable as a scene object (Req 1.1–1.3). */
export function objectFromInteractable(it: Interactable): SceneObject {
  const hasLive = it.live !== undefined;
  const hasTape = it.tape !== undefined;
  return {
    id: it.id,
    of: it.id,
    entity: false,
    bounds: boundsOf(it),
    live: hasLive ? toState(it.live) : hasTape ? null : {},
    tape: hasTape ? toState(it.tape) : null,
  };
}

/** The area's interactables as scene objects, in data order. */
export function objectsFromArea(area: Area): SceneObject[] {
  return (area.interactables ?? []).map(objectFromInteractable);
}

/** Whether the object exists at game time `t`. */
export function presentAt(obj: SceneObject, t: number): boolean {
  return obj.window === undefined || (t >= obj.window[0] && t < obj.window[1]);
}

/** The state tape shows: the tape state, or the live one when there is none (Req 1.2). */
export function tapeState(obj: SceneObject): ObjectState | null {
  return obj.tape ?? obj.live;
}

function view(obj: SceneObject, state: ObjectState): ViewObject {
  return { id: obj.id, of: obj.of, entity: obj.entity, state, bounds: obj.bounds };
}

/** What the player sees at `t` (Req 1.4). */
export function liveView(objects: readonly SceneObject[], t: number): ViewObject[] {
  const out: ViewObject[] = [];
  for (const obj of objects) if (obj.live !== null && presentAt(obj, t)) out.push(view(obj, obj.live));
  return out;
}

/** What the tape shows at `t` (Req 1.4). */
export function tapeView(objects: readonly SceneObject[], t: number): ViewObject[] {
  const out: ViewObject[] = [];
  for (const obj of objects) {
    const state = tapeState(obj);
    if (state !== null && presentAt(obj, t)) out.push(view(obj, state));
  }
  return out;
}

/** Objects that exist only on tape can't be used live (Req 1.3). */
export function isInteractive(obj: SceneObject, t: number): boolean {
  return obj.live !== null && presentAt(obj, t);
}
