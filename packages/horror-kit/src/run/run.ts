// A run = state + log + input list + snapshots. newRun starts one; dispatch adds one Command.
import { withSeq, type LogDraft } from '../core/log.ts';
import { meterBounds } from '../meters/bounds.ts';
import { freshHome } from '../home/home.ts';
import { newDeck } from '../tape/deck.ts';
import type { Command } from './commands.ts';
import { enterFirstPhase } from './entry.ts';
import { cloneState, reduce } from './reducer.ts';
import { clockText, makeLog, newExploreState, newLesserState, type Run, type RunContext, type RunState, type Snapshot } from './state.ts';

export function initialState(seed: number, ctx: RunContext): RunState {
  const g = ctx.data.game;
  const packCharge = meterBounds(ctx.data).battery.max ?? 0;
  const cassettes = Array.from({ length: g.start.cassettes }, (_, i) => ({ id: `cassette-${i + 1}`, minutesLeft: g.start.cassetteMinutes }));
  const packs = Array.from({ length: g.start.batteryPacks }, () => packCharge);
  return {
    format: 1,
    seed: seed >>> 0,
    rngState: ctx.rng.seed(seed),
    night: 1,
    phase: 'dusk',
    clockSec: null,
    meters: {
      nerve: g.start.nerve,
      gas: g.start.gasGallons,
      static: g.start.static,
      conscience: g.start.conscience,
      cash: Math.round(g.start.cash * 100),
      noise: 0,
      // Set by park at an area with power (spec farmhouse-v2).
      power: 0,
    },
    packs,
    activePack: packs.length > 0 ? 0 : null,
    cassettes,
    activeCassette: cassettes[0]?.id ?? null,
    inventory: {},
    bag: [],
    stash: [],
    upgrades: [],
    upgradesBoughtTonight: 0,
    ...(ctx.data.home ? { home: freshHome(ctx.data.home) } : {}),
    rider: null,
    riderHistory: [],
    ridersLeft: [],
    recruited: [],
    areas: Object.fromEntries(ctx.data.area.areas.filter((a) => a.call !== undefined).map((a) => [a.id, 'open' as const])),
    call: null,
    parking: null,
    location: { kind: 'motel', spot: null },
    chainComplete: false,
    drive: null,
    pendingStandoff: null,
    fight: null,
    exorcised: [],
    possessions: {},
    body: null,
    lastFight: null,
    lesser: newLesserState(),
    flags: { omen: null, stronger: [], following: [], inside: [] },
    priceMultiplierTonight: 1,
    clips: [],
    tape: newDeck(),
    nextClipNo: 1,
    nextCassetteNo: cassettes.length + 1,
    tonight: { sold: [], lost: [] },
    history: [],
    banishes: 0,
    rentPaid: null,
    ending: null,
    halt: null,
    recRefused: null,
    explore: newExploreState(),
  };
}

function snapshot(state: RunState, seq: number, ctx: RunContext): Snapshot {
  return { seq, night: state.night, clock: clockText(state, ctx), phase: state.phase, state: cloneState(state) };
}

export function newRun(seed: number, ctx: RunContext): Run {
  const state = initialState(seed, ctx);
  const drafts: LogDraft[] = [];
  const log = makeLog(state, ctx, drafts);
  log('info', `new run, seed ${state.seed} (${ctx.rng.name})`, { seed: state.seed, rng: ctx.rng.name });
  enterFirstPhase(state, ctx, log);
  const entries = withSeq(drafts, 0);
  return { seed: state.seed, state, log: entries, inputs: [], snapshots: [snapshot(state, entries.length, ctx)] };
}

/** Adds one Command to the run. Rejected Commands are recorded too (they log one error entry). */
export function dispatch(run: Run, cmd: Command, ctx: RunContext): Run {
  const before = run.state.phase;
  const result = reduce(run.state, cmd, ctx);
  const lastSeq = run.log.length === 0 ? 0 : (run.log[run.log.length - 1]?.seq ?? 0);
  const entries = withSeq(result.entries, lastSeq);
  const log = [...run.log, ...entries];
  const phaseChanged = result.accepted && (result.state.phase !== before || result.entries.some((e) => e.kind === 'transition'));
  return {
    seed: run.seed,
    state: result.state,
    log,
    inputs: [...run.inputs, JSON.parse(JSON.stringify(cmd)) as Command],
    snapshots: phaseChanged ? [...run.snapshots, snapshot(result.state, log.length === 0 ? 0 : (log[log.length - 1]?.seq ?? 0), ctx)] : run.snapshots,
  };
}

/** Runs a list of Commands from a fresh run. */
export function runAll(seed: number, cmds: readonly Command[], ctx: RunContext): Run {
  let run = newRun(seed, ctx);
  for (const cmd of cmds) run = dispatch(run, cmd, ctx);
  return run;
}
