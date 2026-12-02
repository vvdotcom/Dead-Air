// House power in the run (spec farmhouse-v2, design 4.4): park resets it; the spare fuse goes into the blown slot of
// the panel; the main breaker; the room switches; the drain per lit room and the dark at 0. Every change is a Command
// (or a tick), logged with its data source, so a night replays from its inputs.
import { srcOf } from '../core/log.ts';
import { boundsSrc, tidy } from '../meters/bounds.ts';
import { applyRaw, logMeter } from '../meters/meters.ts';
import type { AreaPower } from '../data/types.ts';
import { areaPower, newPowerState } from '../explore/power.ts';
import type { Handlers } from './handler.ts';
import { hotspotForPose } from './explore.ts';
import { applyPose, exploreSetup } from './live-pose.ts';
import { areaIndex, callArea } from './lookup.ts';
import type { Log, RunContext, RunState } from './state.ts';

function powerSrc(ctx: RunContext, areaId: string, ...path: (string | number)[]): string {
  return srcOf('area', 'areas', areaIndex(ctx.data, areaId), 'power', ...path);
}

/** Park: a fresh panel (fuse out, breaker off, nothing lit) and the house power at the area's `power.start` (0 without). */
export function resetPower(state: RunState, ctx: RunContext, log: Log): void {
  const area = callArea(state, ctx.data);
  const power = area ? areaPower(area) : null;
  state.explore.power = newPowerState();
  const requested = tidy((power?.start ?? 0) - state.meters.power);
  if (requested === 0) return;
  const change = applyRaw(state, 'power', requested, ctx);
  // Without a power block the area has none: back to the meter's bounds (game meters.power).
  logMeter(log, 'power', requested, change, power && area ? [powerSrc(ctx, area.id, 'start')] : boundsSrc('power'), 'the house power at park');
}

/** True while the room's light is on. Allocation-free (combat reads it: the main horror is weaker in a lit room). */
export function roomLit(state: RunState, room: string): boolean {
  return state.explore.power.lit.includes(room);
}

/**
 * The spare fuse into slot `slot` of the panel (from `useItem` on the panel). Only the blown slot works; a wrong or
 * missing slot is refused and the fuse is kept (review Q5).
 */
export function fixFuse(state: RunState, power: AreaPower, areaId: string, slot: number | undefined, ctx: RunContext, log: Log): string | null {
  const { slots, blown, item } = power.fuse;
  if (slot === undefined) return `choose which fuse to replace (1-${slots})`;
  if (slot < 1 || slot > slots) return `the panel has fuses 1-${slots}, not ${slot}`;
  if (state.explore.power.fuseFixed) return 'the blown fuse is already replaced';
  if (slot !== blown) return `fuse ${slot} is not the blown one`;
  const name = ctx.data.items.items.find((x) => x.id === item)?.name ?? item;
  state.inventory[item] = (state.inventory[item] ?? 0) - 1;
  state.explore.power.fuseFixed = true;
  log('info', `replaced fuse ${slot} of ${power.panel} with the ${name}`, { item, on: power.panel, slot, fuseFixed: true, itemUsed: true }, [
    powerSrc(ctx, areaId, 'fuse', 'blown'),
  ]);
  return null;
}

/**
 * A switch hotspot (`light: <room>`) toggles the room's light, if the breaker is on and the house has power. Areas
 * without a power block keep the exploration rule (logged, no effect): returns undefined for them.
 */
export function toggleRoomLight(state: RunState, room: string, ctx: RunContext, log: Log, numbers: Record<string, string | number | boolean>, src: string[]): string | null | undefined {
  const area = callArea(state, ctx.data);
  const power = area ? areaPower(area) : null;
  if (!area || !power) return undefined;
  const p = state.explore.power;
  if (!p.breakerOn) return 'no power: the main breaker is off';
  if (state.meters.power <= 0) return 'no power: the house power is gone';
  const on = !p.lit.includes(room);
  p.lit = on ? [...p.lit, room] : p.lit.filter((r) => r !== room);
  log('info', `switched the ${room} light ${on ? 'on' : 'off'} (${p.lit.length} lit)`, { ...numbers, light: room, lit: on, litRooms: p.lit.length, interacted: true }, src);
  return null;
}

export const houseHandlers: Handlers = {
  throwBreaker(state, cmd, ctx, log) {
    const setup = exploreSetup(state, ctx);
    if (typeof setup === 'string') return setup;
    const power = areaPower(setup.area);
    if (!power) return 'this area has no fuse panel';
    const found = hotspotForPose(state, power.panel, cmd.at, ctx);
    if (typeof found === 'string') return found;
    if (!state.explore.power.fuseFixed) return 'the breaker trips: the blown fuse is still in';
    if (state.explore.power.breakerOn) return 'the main breaker is already on';
    applyPose(state, cmd.at, ctx, log);
    state.explore.power.breakerOn = true;
    log('info', `threw the main breaker on ${power.panel}`, { on: power.panel, breakerOn: true }, [powerSrc(ctx, setup.area.id, 'panel')]);
    return null;
  },
};
