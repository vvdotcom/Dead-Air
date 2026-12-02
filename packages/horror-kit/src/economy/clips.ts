// Clips: footage on a cassette, sold, trimmed or burned in the van.
import { srcOf } from '../core/log.ts';
import type { ClipCategory } from '../data/types.ts';
import { tidy } from '../meters/bounds.ts';
import { stepsForMinutes } from '../meters/clock.ts';
import { changeMeter } from '../meters/meters.ts';
import { advance } from '../meters/time.ts';
import type { Log, RunContext, RunState } from '../run/state.ts';
import { burnTape, trimTapeEntities } from '../run/tape-bridge.ts';
import { hasEffect } from './upgrades.ts';

export interface Clip {
  id: string;
  category: ClipCategory;
  minutes: number;
  entityId: string | null;
  exposure: number;
  cassetteId: string | null;
  areaId: string | null;
  night: number;
  /** The tape-core clip behind this listing, when it was recorded through the tape deck. */
  tapeId?: string;
  /** A fight's footage value (spec combat B.9, task 21): raises the price by game.combat.footage.priceBonusPerPoint. */
  footage?: number;
}

export interface Sale {
  night: number;
  buyerId: string;
  clip: Clip;
  cents: number;
  staticAdded: number;
}

/** Adds a clip to the run with the next clip id. */
export function addClip(state: { clips: Clip[]; nextClipNo: number }, clip: Omit<Clip, 'id'>): Clip {
  const made: Clip = { id: `clip-${state.nextClipNo}`, ...clip };
  state.nextClipNo += 1;
  state.clips.push(made);
  return made;
}

/** `entity-kept` -> `entityKept`, the key used in a buyer's price tables. */
export function categoryKey(category: ClipCategory): string {
  return category.replace(/-([a-z])/g, (_m, c: string) => c.toUpperCase());
}

const BURN_STATIC: readonly ClipCategory[] = ['entity-kept', 'entity-trimmed', 'main'];

function editTime(state: RunState, action: 'trim' | 'burn', ctx: RunContext, log: Log): string | null {
  const steps = stepsForMinutes(ctx.data.game, ctx.data.economy.actionMinutes[action]);
  if (steps === null) return `economy.actionMinutes.${action} is not a whole number of steps`;
  advance(state, { steps, activity: 'passive', reason: action, src: [srcOf('economy', 'actionMinutes', action)] }, ctx, log);
  return null;
}

/** Trims the entity out of an entity-kept clip: it becomes entity-trimmed with no exposure (Req 6.9). */
export function trimClip(state: RunState, clipId: string, ctx: RunContext, log: Log): string | null {
  if (hasEffect(state, ctx.data, 'disablesTrimAndBurn')) return 'an installed upgrade disables trim and burn';
  const clip = state.clips.find((c) => c.id === clipId);
  if (!clip) return `no clip "${clipId}"`;
  if (clip.category !== 'entity-kept') return `only entity-kept clips can be trimmed (${clip.id} is ${clip.category})`;
  const problem = editTime(state, 'trim', ctx, log);
  if (problem) return problem;
  if (clip.tapeId !== undefined) {
    // A tape clip: hide its entities in a tape edit; the samples stay as shot (tape-core Req 5.3).
    const refused = trimTapeEntities(state, clip, ctx);
    if (refused !== null) return refused;
  } else {
    clip.category = 'entity-trimmed';
    clip.exposure = 0;
  }
  log('info', `${clip.id} trimmed: the entity is cut out`, { clip: clip.id, ...(clip.tapeId === undefined ? {} : { tape: clip.tapeId }) });
  return null;
}

/** Burns a clip: it is gone, and burning an entity clip lowers Static (Req 6.9). */
export function burnClip(state: RunState, clipId: string, ctx: RunContext, log: Log): string | null {
  if (hasEffect(state, ctx.data, 'disablesTrimAndBurn')) return 'an installed upgrade disables trim and burn';
  const clip = state.clips.find((c) => c.id === clipId);
  if (!clip) return `no clip "${clipId}"`;
  if (clip.category === 'banish') return 'a banish clip cannot be burned';
  const problem = editTime(state, 'burn', ctx, log);
  if (problem) return problem;
  const refused = burnTape(state, clip);
  if (refused !== null) return refused;
  state.clips = state.clips.filter((c) => c.id !== clip.id);
  log('info', `${clip.id} burned`, { clip: clip.id, minutes: clip.minutes });
  if (BURN_STATIC.includes(clip.category)) {
    const amount = tidy(ctx.data.economy.staticOnBurn.entityClipPerMinute * clip.minutes);
    changeMeter(state, 'static', amount, [srcOf('economy', 'staticOnBurn', 'entityClipPerMinute')], `burn ${clip.id}`, ctx, log);
  }
  return null;
}
