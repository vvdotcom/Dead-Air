// Applying a road event outcome: each effect key exactly once, with its numbers and source (Req 7.5–7.8).
import { srcOf } from '../core/log.ts';
import type { Outcome } from '../data/types.ts';
import { tidy } from '../meters/bounds.ts';
import { stepsForMinutes } from '../meters/clock.ts';
import { changeMeter, meterValue } from '../meters/meters.ts';
import { advance } from '../meters/time.ts';
import { addClip } from '../economy/clips.ts';
import type { Log, RunContext, RunState } from '../run/state.ts';

export type OutcomeResult = { open: { entityId: string; where: string } } | { stranded: true } | { done: true };

const STANDOFF = /^standoff:([a-z0-9-]+)@([a-z0-9-]+)$/;

/** Takes the newest unsold clip, else a cassette with no clips (Req 7.5, D18). */
function confiscate(state: RunState, log: Log, src: string[]): void {
  const clip = state.clips.at(-1);
  if (clip) {
    state.clips.pop();
    state.tonight.lost.push(clip);
    log('info', `${clip.id} confiscated`, { clip: clip.id }, src);
    return;
  }
  const used = new Set(state.clips.map((c) => c.cassetteId));
  const blank = state.cassettes.find((c) => !used.has(c.id) && c.id !== state.activeCassette) ?? state.cassettes.find((c) => !used.has(c.id));
  if (!blank) {
    log('info', 'nothing to confiscate', {}, src);
    return;
  }
  state.cassettes = state.cassettes.filter((c) => c.id !== blank.id);
  if (state.activeCassette === blank.id) state.activeCassette = null;
  log('info', `${blank.id} confiscated`, { cassette: blank.id }, src);
}

/**
 * Applies an outcome. `base` is the data path of the outcome (for example `['roadEvents', 0, 'options', 1, 'success']`).
 * Effects apply in the order of the data object.
 */
export function applyOutcome(outcome: Outcome, base: (string | number)[], state: RunState, ctx: RunContext, log: Log): OutcomeResult {
  const at = (key: string): string[] => [srcOf('events', ...base, key)];
  if (typeof outcome === 'string') {
    const m = STANDOFF.exec(outcome);
    if (m) return { open: { entityId: m[1] ?? '', where: m[2] ?? '' } };
    if (outcome === 'stranded') return { stranded: true };
    log('info', `unknown outcome "${outcome}"`, {}, [srcOf('events', ...base)]);
    return { done: true };
  }
  const g = ctx.data.game;
  for (const [key, value] of Object.entries(outcome)) {
    if (value === undefined) continue;
    switch (key) {
      case 'nerve':
      case 'gas':
      case 'static':
      case 'conscience':
        changeMeter(state, key, value as number, at(key), 'road event', ctx, log);
        break;
      case 'cash':
        changeMeter(state, 'cash', Math.round((value as number) * 100), at(key), 'road event', ctx, log);
        break;
      case 'exposure':
        changeMeter(state, 'static', tidy((value as number) * g.meters.static.exposureToStatic), [...at(key), srcOf('game', 'meters', 'static', 'exposureToStatic')], 'exposure (road event)', ctx, log);
        break;
      case 'timeMinutes': {
        const minutes = value as number;
        if (minutes > 0) {
          const steps = stepsForMinutes(g, minutes);
          if (steps !== null) advance(state, { steps, activity: 'passive', reason: 'road event', src: at(key) }, ctx, log);
        } else if (minutes < 0 && state.drive) {
          state.drive.driveMinutesCut = tidy(state.drive.driveMinutesCut - minutes);
          log('info', `tonight's drive is ${-minutes} min shorter (never below 0)`, { minutesCut: -minutes, totalCut: state.drive.driveMinutesCut }, at(key));
        }
        break;
      }
      case 'footageMinutes': {
        const wanted = value as number;
        const minutes = Math.min(wanted, meterValue(state, 'tape'));
        if (minutes < wanted) log('info', `only ${minutes} of ${wanted} min fit on the cassette`, { wanted, recorded: minutes }, at(key));
        if (minutes > 0) {
          changeMeter(state, 'tape', -minutes, at(key), 'road footage', ctx, log);
          const clip = addClip(state, { category: 'ordinary', minutes, entityId: null, exposure: 0, cassetteId: state.activeCassette, areaId: null, night: state.night });
          log('info', `${clip.id}: ${minutes} min ordinary from the road`, { clip: clip.id, minutes }, at(key));
        }
        break;
      }
      case 'tapeConfiscated':
        for (let n = 0; n < (value as number); n++) confiscate(state, log, at(key));
        break;
      case 'priceMultiplierTonight':
        state.priceMultiplierTonight = tidy(state.priceMultiplierTonight * (value as number));
        log('info', `tonight's prices ×${value as number} (now ×${state.priceMultiplierTonight})`, { multiplier: value as number, now: state.priceMultiplierTonight }, at(key));
        break;
      case 'note':
        log('info', String(value), {}, at(key));
        break;
      default:
        log('info', `unknown effect "${key}" ignored`, {}, at(key));
    }
  }
  return { done: true };
}
