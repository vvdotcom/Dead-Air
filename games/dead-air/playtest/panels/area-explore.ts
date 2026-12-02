// Area panel (spec exploration Req 13): the area stub's sections, and for an area with rooms the exploration greybox:
// the pose live ticks carry, a manual step, the exits of the room (takeExit), its hotspots (interact) and the carried
// list (useItem). Every button dispatches a kit Command with its Preview cost; the pose and inputs are panel-local.
import {
  areaMapOf,
  callArea,
  carriedList,
  hotspotInReach,
  roomHotspots,
  spanOf,
  type AreaMap,
  type Command,
  type Facing,
  type Gait,
  type Pose,
  type RunState,
} from 'horror-kit';
import { actionButton, h, kv, section, type Child } from '../shell/dom.ts';
import type { PanelCtx } from '../shell/panel.ts';
import { areaStubSections } from './area-stub.ts';
import { houseSections } from './area-house.ts';
import { bagSections } from './area-bag.ts';
import { numberField, selectField, simplePanel, title } from './simple.ts';

// Panel-local pose (what the player would be doing); not a tuning number.
const local: { pose: Pose | null; lastAt: string; area: string | null } = { pose: null, lastAt: '', area: null };

function startPose(state: RunState, ctx: PanelCtx): Pose | null {
  const area = callArea(state, ctx.data);
  if (!area?.entry) return null;
  return { room: area.entry.room, x: area.entry.x, facing: area.entry.facing, gait: 'still' };
}

/** Follows the run's pose after a takeExit or a tick from elsewhere. */
function syncPose(state: RunState, ctx: PanelCtx): void {
  if (local.area !== state.call) {
    local.area = state.call;
    local.pose = startPose(state, ctx);
    local.lastAt = '';
  }
  const at = state.explore.at;
  const key = at ? JSON.stringify(at) : '';
  if (at && key !== local.lastAt) local.pose = { ...at };
  local.lastAt = key;
}

function at(x?: number): Pose {
  const p = local.pose as Pose;
  return { ...p, x: x ?? p.x };
}

function exploreSections(ctx: PanelCtx, state: RunState, refresh: () => void, map: AreaMap): Child[] {
  const area = callArea(state, ctx.data);
  const pose = local.pose;
  if (!area || !pose) return [];
  ctx.setLivePose(state.phase === 'area' ? pose : null);
  const reach = ctx.data.game.explore?.reachPx ?? 0;
  const walkable = [...map.rooms.values()].filter((r) => r.walkable);
  const flags = ctx.liveFlags();
  const step: Command = { type: 'tick', steps: 1, at: { ...pose }, ...(flags.record ? { record: true } : {}), ...(flags.light ? { light: true } : {}) };
  const set = (p: Partial<Pose>): void => {
    local.pose = { ...pose, ...p };
    refresh();
  };
  const room = map.rooms.get(pose.room);
  const exits = (room?.exits ?? []).filter((e) => e.kind !== 'van' && e.to !== null && e.x !== null);
  const hotspots = roomHotspots(area, pose.room, state.explore.taken);
  const near = hotspotInReach(hotspots, pose.x, reach);
  const carried = carriedList(state, ctx.data);
  const span = spanOf(map, pose.room);

  return [
    section(
      'exploration: where you stand',
      h(
        'div',
        { class: 'row' },
        selectField('room', pose.room, walkable.map((r) => [r.id, r.id]), (v) => {
          const r = map.rooms.get(v);
          const [lo, hi] = spanOf(map, v);
          const mid = r ? Math.round(r.rect[0] + r.rect[2] / 2) : pose.x;
          set({ room: v, x: Math.min(hi, Math.max(lo, mid)) });
        }, 'explore-room'),
        numberField(`x (${span[0]}-${span[1]})`, pose.x, (v) => set({ x: Math.round(v) }), 'explore-x'),
        selectField('facing', pose.facing, [['left', 'left'], ['right', 'right']], (v) => set({ facing: v as Facing }), 'explore-facing'),
        selectField('gait', pose.gait, [['still', 'still'], ['walk', 'walk'], ['run', 'run']], (v) => set({ gait: v as Gait }), 'explore-gait'),
      ),
      h(
        'div',
        { class: 'row' },
        actionButton(ctx, `Step 1 s here${flags.record ? ' (REC)' : ''}${flags.light ? ' (light)' : ''}`, step, { testId: 'explore-step' }),
        h('span', { class: 'dim' }, 'live ticks carry this pose; REC held and light on are in the debug panel'),
      ),
      kv([
        ['last pose', state.explore.at ? `${state.explore.at.room} x ${state.explore.at.x} ${state.explore.at.facing} ${state.explore.at.gait}` : null],
        ['light', state.explore.light ? 'on' : 'off'],
        ['taken', state.explore.taken.join(', ') || null],
      ]),
    ),
    section(
      'exits and things here',
      h(
        'div',
        { class: 'row' },
        ...exits.map((e) => actionButton(ctx, `${e.kind} to ${e.to ?? ''}`, { type: 'takeExit', to: e.to ?? '', at: at(e.x ?? pose.x) }, { testId: `exit-${e.to ?? ''}` })),
        ...hotspots.map((hs) =>
          actionButton(ctx, `${hs.kind} ${hs.id}`, { type: 'interact', id: hs.id, at: at(Math.round(hs.bounds[0] + hs.bounds[2] / 2)) }, { testId: `hotspot-${hs.id}` }),
        ),
      ),
    ),
    section(
      'carried',
      h(
        'div',
        { class: 'row' },
        ...carried.map((c) =>
          actionButton(
            ctx,
            `use ${c.name} ×${c.count}${near ? ` on ${near.id}` : ''}`,
            near ? { type: 'useItem', itemId: c.itemId, on: near.id, at: { ...pose } } : { type: 'useItem', itemId: c.itemId },
            { testId: `use-${c.itemId}` },
          ),
        ),
        carried.length === 0 ? h('span', { class: 'dim' }, 'nothing carried') : null,
      ),
    ),
  ];
}

export const areaExplorePanel = simplePanel('area', 'area-explore', (ctx, state, refresh) => {
  const area = callArea(state, ctx.data);
  let map: AreaMap | null = null;
  try {
    map = area?.rooms && area.rooms.length > 0 && ctx.data.game.explore ? areaMapOf(area, ctx.data) : null;
  } catch {
    map = null;
  }
  if (map) syncPose(state, ctx);
  else ctx.setLivePose(null);
  const house = map && area && local.pose ? houseSections(ctx, state, refresh, area, local.pose) : [];
  const bag = bagSections(ctx, state, refresh, area ?? null, map ? local.pose : null, map);
  return [title('Area', area?.name), ...(map ? exploreSections(ctx, state, refresh, map) : []), ...bag, ...house, ...areaStubSections(ctx, state, refresh)];
});
