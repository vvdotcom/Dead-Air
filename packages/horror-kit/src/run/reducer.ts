// The run state machine: reduce(state, command, context) -> next state + log entries. Pure (Req 8.15).
import type { LogDraft, LogValue } from '../core/log.ts';
import { ALLOWED_IN, FIGHT_COMMANDS, OPEN_STANDOFF_COMMANDS, STANDOFF_COMMANDS, commandProblem, type Command, type CommandType } from './commands.ts';
import { areaHandlers } from './area.ts';
import { bagHandlers, reconcileBag } from './bag.ts';
import { closeFight, fightHandlers } from './fight.ts';
import { exploreHandlers } from './explore.ts';
import { houseHandlers } from './house.ts';
import { homeHandlers } from './home.ts';
import { confrontationHandlers } from './confrontation.ts';
import { dawnHandlers } from './dawn.ts';
import { driveHandlers } from './drive.ts';
import { duskHandlers } from './dusk.ts';
import { enterPhase } from './entry.ts';
import { modifierFor } from './endings.ts';
import type { Handler, Handlers } from './handler.ts';
import { makeLog, type Log, type RunContext, type RunState } from './state.ts';
import { debugHandlers } from './debug.ts';
import { sellHandlers } from './sell.ts';
import { pruneDeck } from './tape-bridge.ts';
import { closeLiveRecording, keepsRecording } from './live-record.ts';
import { closeStandoff, standoffHandlers } from './standoff.ts';
import { standoffPlayHandlers } from './standoff-play.ts';
import { vanHandlers } from './van.ts';

const HANDLERS: Handlers = {
  ...duskHandlers,
  ...driveHandlers,
  ...areaHandlers,
  ...exploreHandlers,
  ...houseHandlers,
  ...homeHandlers,
  ...bagHandlers,
  ...fightHandlers,
  ...vanHandlers,
  ...confrontationHandlers,
  ...dawnHandlers,
  ...sellHandlers,
  ...standoffHandlers,
  ...standoffPlayHandlers,
  ...debugHandlers,
  note(_state, cmd, _ctx, log) {
    log('info', cmd.text, { note: true });
    return null;
  },
};

export interface ReduceResult {
  state: RunState;
  entries: LogDraft[];
  accepted: boolean;
  reason: string | null;
}

/** Command types that have a handler. */
export function implementedCommands(): string[] {
  return Object.keys(HANDLERS);
}

export function cloneState(state: RunState): RunState {
  return JSON.parse(JSON.stringify(state)) as RunState;
}

function payloadNumbers(cmd: Command): Record<string, LogValue> {
  const out: Record<string, LogValue> = {};
  const primitive = (v: unknown): v is LogValue => v === null || typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
  for (const [k, v] of Object.entries(cmd)) {
    if (k === 'type') continue;
    if (primitive(v)) out[k] = v;
    // One level of an object payload (the pose `at`), as `at.room`, `at.x`, ...
    else if (v !== null && typeof v === 'object' && !Array.isArray(v)) for (const [sk, sv] of Object.entries(v)) if (primitive(sv)) out[`${k}.${sk}`] = sv;
  }
  return out;
}

function reject(state: RunState, ctx: RunContext, type: string, reason: string): ReduceResult {
  const entries: LogDraft[] = [];
  makeLog(state, ctx, entries)('error', `${type} refused in ${state.phase}: ${reason}`, { command: type, phase: state.phase, reason });
  return { state, entries, accepted: false, reason };
}

/** Hard stops raised by the meters while the Command ran (Req 8.8, 8.10). */
function applyHalts(state: RunState, ctx: RunContext, log: Log): void {
  if (state.halt === 'static-max') {
    state.halt = null;
    const id = ctx.data.game.meters.static.atMax.replace(/^ending:/, '');
    state.ending = { id, modifier: modifierFor(state, ctx.data) };
    log('info', `Static reached ${ctx.data.game.meters.static.max}: the run ends`, { static: state.meters.static, ending: id }, [
      'game#/meters/static/atMax',
    ]);
    if (state.phase !== 'ended') enterPhase(state, 'ended', ctx, log);
    return;
  }
  if (state.halt === 'stranded') {
    state.halt = null;
    if (state.phase !== 'dawn' && state.phase !== 'ended') {
      log('info', 'stranded: the night ends where the van is', { gas: state.meters.gas }, ['game#/meters/gas/atMin']);
      enterPhase(state, 'dawn', ctx, log, { debug: !['drive', 'van', 'area', 'sell'].includes(state.phase) });
    }
    return;
  }
  if (state.halt === 'nerve-zero') {
    state.halt = null;
    nerveZero(state, ctx, log);
  }
  if (state.halt === 'clock-end') {
    state.halt = null;
    if (['drive', 'park', 'area', 'van', 'confrontation'].includes(state.phase)) {
      log('info', `${ctx.data.game.clock.end}: the night is over; back at the van to sell`, { clockEnd: ctx.data.game.clock.end }, ['game#/clock/end']);
      closeStandoff(state, null, ctx, log);
      closeFight(state, ctx, log);
      if (state.phase === 'van') enterPhase(state, 'sell', ctx, log);
      else {
        state.location = { kind: 'van', spot: null };
        enterPhase(state, 'sell', ctx, log);
      }
    }
    return;
  }
  if (state.halt === 'deadline') {
    state.halt = null;
    if (state.phase === 'sell') {
      log('info', 'the last buyer deadline has passed', {}, ['economy#/buyers']);
      enterPhase(state, 'dawn', ctx, log);
    }
  }
}

/** Nerve 0 in the area: drop the camera and run to the van; the camera's cassette and its clips are lost (Req 8.11). */
function nerveZero(state: RunState, ctx: RunContext, log: Log): void {
  if (state.phase !== 'area') return;
  const cassette = state.activeCassette;
  const lost = state.clips.filter((c) => c.cassetteId !== null && c.cassetteId === cassette);
  state.clips = state.clips.filter((c) => !lost.includes(c));
  state.tonight.lost.push(...lost);
  state.cassettes = state.cassettes.filter((c) => c.id !== cassette);
  state.activeCassette = null;
  log('info', `nerve gone: you drop the camera and run to the van; ${cassette ?? 'no cassette'} and ${lost.length} clip(s) on it are lost`, {
    cassette,
    clipsLost: lost.length,
  }, ['game#/meters/nerve/atMin']);
  closeStandoff(state, null, ctx, log);
  enterPhase(state, 'van', ctx, log);
}

export function reduce(state: RunState, input: unknown, ctx: RunContext): ReduceResult {
  const problem = commandProblem(input);
  const typeText = typeof (input as { type?: unknown } | null)?.type === 'string' ? String((input as { type: string }).type) : 'command';
  if (problem) return reject(state, ctx, typeText, `bad command: ${problem}`);
  const cmd = input as Command;
  const isDebug = cmd.type === 'note' || cmd.type.startsWith('debug');

  if (state.phase === 'ended' && !isDebug) return reject(state, ctx, cmd.type, 'the run has ended');
  if (state.pendingStandoff && !STANDOFF_COMMANDS.includes(cmd.type)) return reject(state, ctx, cmd.type, 'a standoff is open');
  if (state.fight && !FIGHT_COMMANDS.includes(cmd.type)) return reject(state, ctx, cmd.type, 'a fight is open');
  if ((cmd.type === 'fightTurn' || cmd.type === 'leaveFight') && !state.fight) return reject(state, ctx, cmd.type, 'no fight is open');
  if (OPEN_STANDOFF_COMMANDS.includes(cmd.type) && !state.pendingStandoff) return reject(state, ctx, cmd.type, 'no standoff is open');
  const allowed = ALLOWED_IN[cmd.type];
  if (allowed !== 'any' && !allowed.includes(state.phase)) return reject(state, ctx, cmd.type, `${cmd.type} is not allowed in ${state.phase}`);
  const handler = HANDLERS[cmd.type] as Handler<CommandType> | undefined;
  if (!handler) return reject(state, ctx, cmd.type, `${cmd.type} is not implemented yet`);

  const next = cloneState(state);
  const entries: LogDraft[] = [];
  const log = makeLog(next, ctx, entries);
  log('input', cmd.type, payloadNumbers(cmd));
  // A clip never spans another Command (camcorder-view design D6). A refused Command returns the old state.
  if (next.tape.recording !== null && !keepsRecording(cmd)) closeLiveRecording(next, 'stopped', ctx, log);
  const reason = handler(next, cmd as never, ctx, log);
  if (reason !== null) return reject(state, ctx, cmd.type, reason);
  // The grid inventory follows the counts (spec inventory-loot).
  reconcileBag(next, ctx);
  applyHalts(next, ctx, log);
  pruneDeck(next);
  return { state: next, entries, accepted: true, reason: null };
}
