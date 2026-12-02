// The scene objects of one screen (spec exploration, design 4.5): the area's interactables in rooms on that screen,
// minus the ones taken, plus one entity object per placement. On tape an entity is present and faces the lens (GDD §5).
import type { Area, KitData } from '../data/types.ts';
import { objectFromInteractable, toState } from '../tape/objects.ts';
import type { SceneObject } from '../tape/types.ts';
import type { AreaMap } from './area-map.ts';

/** The visible box of a placed entity: its figure at x on the room's floor, or null without a figure. */
export function placementBounds(figure: readonly number[] | undefined, x: number, floor: number): [number, number, number, number] | null {
  if (!figure || figure.length < 4) return null;
  const [left = 0, top = 0, w = 0, h = 0] = figure;
  return [x + left, floor + top, w, h];
}

/** Fills `out` (cleared first) with the scene objects of `screen` and returns it. */
export function screenObjects(area: Area, map: AreaMap, screen: string, data: KitData, taken: readonly string[], out: SceneObject[]): SceneObject[] {
  out.length = 0;
  for (const it of area.interactables ?? []) {
    const room = it['room'];
    if (typeof room !== 'string' || map.rooms.get(room)?.screen !== screen || taken.includes(it.id)) continue;
    out.push(objectFromInteractable(it));
  }
  (area.placements ?? []).forEach((p, i) => {
    const room = map.rooms.get(p.room);
    if (!room || room.screen !== screen) return;
    const entity = data.entity.entities.find((e) => e.id === p.entity);
    out.push({
      id: `${p.entity}-${i + 1}`,
      of: p.entity,
      entity: true,
      bounds: placementBounds(entity?.figure, p.x, room.floor),
      live: p.live === null ? null : toState(p.live),
      tape: { facingLens: true },
    });
  });
  return out;
}
