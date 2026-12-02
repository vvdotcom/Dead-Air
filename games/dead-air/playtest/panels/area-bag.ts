// The bag in the area panel (spec inventory-loot Req 8.2, task 19): a search button per container (at it, with its
// cost), the bag, the stash and the open containers as small grids (one cell per text box), a move by select boxes and
// take all. Every button is a kit Command (`search`, `moveItem`, `takeAll`), so the costs and refusals are the kit's.
import { bagConfig, bagGrid, carriedWeight, loadOf, spanOf, VAN, type Area, type AreaMap, type Command, type GridSpec, type Pose, type RunState, type Stowed } from 'horror-kit';
import { actionButton, h, kv, section, type Child } from '../shell/dom.ts';
import type { PanelCtx } from '../shell/panel.ts';
import { selectField } from './simple.ts';

// Panel-local: the unit picked to move and where it goes; not tuning numbers.
const pick = { unit: '', to: '', cell: '0,0', rot: false };

const key = (p: Stowed): string => `${p.c}|${p.x}|${p.y}|${p.item}`;

/** A grid as text rows: each cell is the item's first letters (a dot when empty). */
function gridText(list: readonly Stowed[], grid: GridSpec, shapes: (id: string) => [number, number]): HTMLElement {
  const cells: string[][] = Array.from({ length: grid.rows }, () => Array.from({ length: grid.cols }, () => '·'));
  for (const p of list) {
    if (p.c !== grid.id) continue;
    const [w0, h0] = shapes(p.item);
    const [w, hh] = grid.hand ? [1, 1] : p.rot ? [h0, w0] : [w0, h0];
    for (let y = 0; y < hh; y++) for (let x = 0; x < w; x++) if (cells[p.y + y]?.[p.x + x] !== undefined) (cells[p.y + y] as string[])[p.x + x] = p.item.slice(0, 4);
  }
  return h('pre', { class: 'bag-grid', 'data-testid': `bag-grid-${grid.id}` }, `${grid.id}\n${cells.map((r) => r.map((c) => c.padEnd(4)).join(' ')).join('\n')}`);
}

export function bagSections(ctx: PanelCtx, state: RunState, refresh: () => void, area: Area | null, pose: Pose | null, map: AreaMap | null): Child[] {
  const bag = bagConfig(ctx.data);
  if (!bag) return [];
  const shapes = (id: string): [number, number] => {
    const it = ctx.data.items.items.find((i) => i.id === id);
    return it ? [it.slots[0], it.slots[1]] : [1, 1];
  };
  const kg = carriedWeight(state, ctx.data);
  // The containers searched and in reach now, and the stash in the van.
  const open: GridSpec[] = [];
  if (state.phase === 'van' || state.phase === 'dusk') open.push(bagGrid(bag, VAN) as GridSpec);
  const containers = (area?.interactables ?? []).filter((it) => it['search'] !== undefined);
  for (const it of containers) {
    const s = it['search'] as { grid: [number, number] };
    if (state.explore.containers[it.id] !== undefined) open.push({ id: it.id, cols: s.grid[0], rows: s.grid[1], hand: false, small: false });
  }
  // The camera slot is a line (its cassette is the run's, not a unit); a cassette moved to it is loaded (task 14).
  const carried = bag.containers.filter((c) => c.camera !== true).map((c) => bagGrid(bag, c.id) as GridSpec);
  const camera = bag.containers.find((c) => c.camera === true);
  const listOf = (g: GridSpec): Stowed[] => (g.id === VAN ? state.stash : bag.containers.some((c) => c.id === g.id) ? state.bag : (state.explore.containers[g.id] ?? []));
  const units = [...carried, ...open].flatMap((g) => listOf(g).filter((p) => p.c === g.id));
  const targets = [...carried, ...(camera ? [bagGrid(bag, camera.id) as GridSpec] : []), ...open];
  if (!units.some((p) => key(p) === pick.unit)) pick.unit = units[0] ? key(units[0]) : '';
  if (!targets.some((g) => g.id === pick.to)) pick.to = targets[0]?.id ?? '';
  const unit = units.find((p) => key(p) === pick.unit);
  const target = targets.find((g) => g.id === pick.to);
  const cells: [string, string][] = target ? Array.from({ length: target.cols * target.rows }, (_, i) => `${i % target.cols},${Math.floor(i / target.cols)}`).map((c) => [c, c]) : [];
  if (!cells.some(([c]) => c === pick.cell)) pick.cell = '0,0';
  const [tx, ty] = pick.cell.split(',').map(Number) as [number, number];
  const move: Command | null = unit && target ? { type: 'moveItem', item: unit.item, from: unit.c, fx: unit.x, fy: unit.y, to: target.id, tx, ty, rot: pick.rot } : null;
  // A search per container, at its centre (the pose moves there, as the house panel's buttons do), with what it costs.
  const searchAt = (it: (typeof containers)[number]): Pose | null => {
    const r = it.rect as number[] | null | undefined;
    const room = it['room'];
    if (!Array.isArray(r) || typeof room !== 'string') return null;
    // The centre of the container, kept inside the room's walk span (a dresser against the wall is reached from its end).
    const [lo, hi] = map ? spanOf(map, room) : [-Infinity, Infinity];
    const x = Math.min(hi, Math.max(lo, Math.round((r[0] ?? 0) + (r[2] ?? 0) / 2)));
    return { room, x, facing: pose?.facing ?? 'right', gait: 'still' };
  };
  return [
    section(
      'bag',
      kv([
        ['carried', `${kg} kg of ${bag.carry.limit} (max ${bag.carry.max}) · ${loadOf(kg, bag)}`],
        ['camera', state.activeCassette ? `${state.activeCassette} (${state.cassettes.find((c) => c.id === state.activeCassette)?.minutesLeft ?? 0} min)` : null],
        ['stash', state.stash.map((p) => p.item).join(', ') || null],
      ]),
      h(
        'div',
        { class: 'row' },
        ...containers.map((it) => {
          const s = it['search'] as { minutes: number; noise: number; nerve?: number };
          const cost = `${s.minutes} min, noise +${s.noise}${s.nerve ? `, nerve -${s.nerve}` : ''}`;
          const done = state.explore.containers[it.id] !== undefined;
          const at = searchAt(it);
          return at ? actionButton(ctx, done ? `${it.id} (searched)` : `search ${it.id} (${cost})`, { type: 'search', id: it.id, at }, { testId: `bag-search-${it.id}` }) : null;
        }),
        ...open.filter((g) => g.id !== VAN).map((g) => actionButton(ctx, `take all from ${g.id}`, { type: 'takeAll', from: g.id }, { testId: `bag-takeall-${g.id}` })),
      ),
      h('div', { class: 'row bag-grids' }, ...[...carried, ...open].map((g) => gridText(listOf(g), g, shapes))),
      h(
        'div',
        { class: 'row' },
        selectField('move', pick.unit, units.map((p) => [key(p), `${p.item} (${p.c} ${p.x},${p.y})`]), (v) => ((pick.unit = v), refresh()), 'bag-unit'),
        selectField('to', pick.to, targets.map((g) => [g.id, g.id]), (v) => ((pick.to = v), refresh()), 'bag-to'),
        selectField('cell', pick.cell, cells, (v) => ((pick.cell = v), refresh()), 'bag-cell'),
        selectField('turned', pick.rot ? 'yes' : 'no', [['no', 'no'], ['yes', 'yes']], (v) => ((pick.rot = v === 'yes'), refresh()), 'bag-rot'),
        move ? actionButton(ctx, 'move', move, { testId: 'bag-move' }) : h('span', { class: 'dim' }, 'nothing to move'),
      ),
    ),
  ];
}
