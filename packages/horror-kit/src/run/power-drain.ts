// The house power one clock step costs (spec farmhouse-v2 Req 6.2): the area's drain per lit room times the lit rooms.
// Kept apart from run/house.ts so meters/time.ts can charge it in every step without an import cycle.
import { srcOf } from '../core/log.ts';
import { areaIndex, callArea } from './lookup.ts';
import type { RunContext, RunState } from './state.ts';

export interface PowerDrain {
  amount: number;
  src: string[];
}

/** The drain of one step (negative), or null with nothing lit, no power left or no power block. */
export function powerDrainStep(state: RunState, ctx: RunContext): PowerDrain | null {
  const lit = state.explore.power.lit.length;
  if (lit === 0 || state.meters.power <= 0) return null;
  const area = callArea(state, ctx.data);
  const power = area?.power;
  if (!area || !power) return null;
  return {
    amount: -power.drainPerLitRoomPerSecond * lit,
    src: [srcOf('area', 'areas', areaIndex(ctx.data, area.id), 'power', 'drainPerLitRoomPerSecond')],
  };
}
