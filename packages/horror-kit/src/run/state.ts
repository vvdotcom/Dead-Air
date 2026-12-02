// The run: one playthrough of every night. Plain JSON data, so it can be cloned, snapshotted and replayed.
import type { RngAlgorithm } from '../core/rng.ts';
import type { LogDraft, LogEntry, LogKind, LogValue } from '../core/log.ts';
import type { KitData, ShopBindings } from '../data/types.ts';
import type { Clip, Sale } from '../economy/clips.ts';
import { formatClock } from '../meters/clock.ts';
import type { TapeDeck } from '../tape/types.ts';
import type { Command } from './commands.ts';
import type { Pose } from '../explore/pose.ts';
import type { Stowed } from '../inventory/grid.ts';
import { newPowerState, type PowerState } from '../explore/power.ts';
import type { OpenStandoff, RoundLine, StandoffOutcome } from '../standoff/types.ts';
import type { FightLine, FightOutcome, OpenFight } from '../combat/fight.ts';

export type Phase = 'dusk' | 'drive' | 'park' | 'area' | 'van' | 'confrontation' | 'sell' | 'dawn' | 'ended';

export const PHASES: readonly Phase[] = ['dusk', 'drive', 'park', 'area', 'van', 'confrontation', 'sell', 'dawn', 'ended'];

export type LocationKind = 'motel' | 'road' | 'area' | 'spot' | 'van' | 'highway';

export interface Location {
  kind: LocationKind;
  /** Signal spot (`where` in the area's `signal` list) when kind is `spot`. */
  spot: string | null;
}

export type AreaStatus = 'open' | 'done' | 'lost';

export interface NightRecord {
  night: number;
  call: string | null;
  sold: Sale[];
  lost: Clip[];
  rentPaid: boolean | null;
}

export type Halt = null | 'static-max' | 'stranded' | 'nerve-zero' | 'clock-end' | 'deadline';

/** Which halt wins when several happen in one Command (first wins). */
export const HALT_ORDER: readonly Exclude<Halt, null>[] = ['static-max', 'stranded', 'nerve-zero', 'clock-end', 'deadline'];

/** Raises a halt unless a stronger one is already set. */
export function raiseHalt(state: RunState, halt: Exclude<Halt, null>): void {
  if (state.halt === null || HALT_ORDER.indexOf(halt) < HALT_ORDER.indexOf(state.halt)) state.halt = halt;
}

export interface HomeState {
  rooms: string[];
  upgrades: string[];
  /** The horror knocking at the door this dusk, or null. */
  knock: string | null;
}

export interface RunState {
  format: 1;
  seed: number;
  rngState: number;
  night: number;
  phase: Phase;
  /** Game seconds since `clock.start`; null before the clock starts (Dusk). */
  clockSec: number | null;
  /** nerve, gas, static, conscience, noise, house power in their units; cash in whole cents. */
  meters: { nerve: number; gas: number; static: number; conscience: number; cash: number; noise: number; power: number };
  /** Charge of each battery pack; the camera holds `activePack`. */
  packs: number[];
  activePack: number | null;
  cassettes: { id: string; minutesLeft: number }[];
  activeCassette: string | null;
  inventory: Record<string, number>;
  /** Spec inventory-loot: where each carried unit sits (bag containers, `loose`); kept in step with `inventory`. */
  bag: Stowed[];
  /** The van stash (spec inventory-loot A.4): kept between areas. */
  stash: Stowed[];
  upgrades: string[];
  upgradesBoughtTonight: number;
  /** The player's house (spec home-base): rooms and upgrades owned, the horror at the door tonight. Absent in older saves. */
  home?: HomeState;
  rider: { id: string; patience: number } | null;
  riderHistory: (string | null)[];
  ridersLeft: string[];
  /** Riders freed from a horror's host (a capture, spec combat host): always in the party from then on. Absent in older saves. */
  recruited?: string[];
  areas: Record<string, AreaStatus>;
  call: string | null;
  parking: string | null;
  location: Location;
  chainComplete: boolean;
  drive: {
    eventIds: string[];
    resolved: Record<string, { index: number; success: boolean }>;
    driveMinutesCut: number;
  } | null;
  /** The open standoff (spec standoff, design D9): entityId, where, source and its round state. */
  pendingStandoff: OpenStandoff | null;
  /** What happened with the lesser horrors (spec standoff, design 5.2). */
  lesser: LesserState;
  /** The open fight (spec combat), or null. */
  fight: OpenFight | null;
  /** Times each cursed tape possessed the player (spec finishers): each use makes the next one longer and dearer. */
  possessions: Record<string, number>;
  /** Horrors exorcised for the run (spec finishers C): never fought or filmed again. */
  exorcised: string[];
  /** Horrors whose cursed tape was sold (in order): where they were goes quiet. */
  tapesSold?: string[];
  /** Horrors whose cursed tape was played (in order): the tape is used up. */
  tapesPlayed?: string[];
  /** A played tape's rule on the next fights (its horror, the tape, fights left), or null. */
  borrowed?: { entityId: string; tape: string; fights: number } | null;
  /** The player's body HP by part, carried from fight to fight (spec combat B.8); null before the first fight. */
  body: Record<string, number> | null;
  /** The last closed fight, for the end card and the edit bay. */
  lastFight: { entityId: string; where: string; outcome: FightOutcome | null; turns: number; footage: number; highlights: number; filmedTurns: number; lines: FightLine[] } | null;
  flags: { omen: string | null; stronger: string[]; following: string[]; inside: string[] };
  priceMultiplierTonight: number;
  clips: Clip[];
  /** Tape-core: every clip filmed through the camcorder, its edits and the clues found (tape-core design §9). */
  tape: TapeDeck;
  nextClipNo: number;
  nextCassetteNo: number;
  tonight: { sold: Sale[]; lost: Clip[] };
  history: NightRecord[];
  banishes: number;
  rentPaid: boolean | null;
  ending: { id: string; modifier: string | null } | null;
  /** Set by meters and time steps when a hard stop happens; consumed by the reducer after each Command. */
  halt: Halt;
  /** Why the last `tick` that asked to record could not, so the refusal is logged once (camcorder-view Req 6.6). */
  recRefused: string | null;
  /** Exploration (spec exploration): the last pose, the camera light, taken interactables, unlocked exits. */
  explore: ExploreState;
}

export interface ExploreState {
  /** The pose of the last tick or exit; null outside the area and before the first pose. */
  at: Pose | null;
  /** The camera light counted for the last step. */
  light: boolean;
  /** Why the last tick that asked for the light could not have it (logged once). */
  lightRefused: string | null;
  /** Interactable ids picked up (no longer in the scene). */
  taken: string[];
  /** Unlock ids that open exits with `requires` (set by the area rows). */
  unlocked: string[];
  /** House power (spec farmhouse-v2): the fuse, the breaker and the lit rooms; the level is `meters.power`. */
  power: PowerState;
  /** Containers already searched (spec inventory-loot), so each is searched once. */
  searched: string[];
  /** The hide spot the player is in (spec farmhouse-v2 D12), or null. */
  hiding: string | null;
  /** Searched world containers and what is left in them (spec inventory-loot A.2), for the night. */
  containers: Record<string, Stowed[]>;
}

export function newExploreState(): ExploreState {
  return { at: null, light: false, lightRefused: null, taken: [], unlocked: [], power: newPowerState(), searched: [], hiding: null, containers: {} };
}

export interface LesserTonight {
  /** How tonight's last standoff with it ended (null: none ended, or the night closed it). */
  outcome: StandoffOutcome | null;
  /** Action ids with a once-per-night limit used on it tonight. */
  used: string[];
  vanVisited: boolean;
}

export interface LesserState {
  /** Per entity id; cleared at dusk. */
  tonight: Record<string, LesserTonight>;
  /** The last closed standoff (for the scene's end card and the edit bay); cleared at dusk. */
  last: { entityId: string; where: string; outcome: StandoffOutcome | null; rounds: number; hold: number; reach: number; lines: RoundLine[] } | null;
  /** Entities whose want the player learned (kept for the run, design D7). */
  wantsKnown: string[];
}

export function newLesserState(): LesserState {
  return { tonight: {}, last: null, wantsKnown: [] };
}

export interface Snapshot {
  /** Seq of the last log entry before the snapshot. */
  seq: number;
  night: number;
  clock: string | null;
  phase: Phase;
  state: RunState;
}

export interface Run {
  seed: number;
  state: RunState;
  log: LogEntry[];
  inputs: Command[];
  snapshots: Snapshot[];
}

export interface RunContext {
  data: KitData;
  shop: ShopBindings;
  rng: RngAlgorithm;
}

export type Log = (kind: LogKind, text: string, numbers?: Record<string, LogValue>, src?: string[]) => void;

/** A logger that stamps each entry with the state's night, clock and phase at the moment it is written. */
export function makeLog(state: RunState, ctx: RunContext, out: LogDraft[]): Log {
  return (kind, text, numbers = {}, src = []) => {
    out.push({
      night: state.night,
      clock: state.clockSec === null ? null : formatClock(ctx.data.game, state.clockSec),
      phase: state.phase,
      kind,
      text,
      numbers,
      src,
    });
  };
}

export function clockText(state: RunState, ctx: RunContext): string | null {
  return state.clockSec === null ? null : formatClock(ctx.data.game, state.clockSec);
}
