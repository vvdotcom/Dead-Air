// The standoff resolver's types (spec standoff, design 4.1). Pure data: the run keeps an OpenStandoff in its state.
import type { EntityStandoff, StandoffRules } from '../data/standoff-types.ts';
import type { Item, Rider } from '../data/types.ts';

export type StandoffOutcome = 'gone' | 'following' | 'inside' | 'got-want';

export const STANDOFF_OUTCOMES: readonly StandoffOutcome[] = ['gone', 'following', 'inside', 'got-want'];

export type StandoffSource = 'road' | 'area' | 'van';

/** Signed changes. `reach` is in steps: + pushes the horror back, - brings it closer (design D1). */
export interface StandoffDelta {
  hold: number;
  reach: number;
  nerve: number;
  battery: number;
  tapeMinutes: number;
  static: number;
  exposure: number;
  patience: number;
  items: number;
}

export type StandoffDeltaKey = keyof StandoffDelta;

export const DELTA_KEYS: readonly StandoffDeltaKey[] = ['hold', 'reach', 'nerve', 'battery', 'tapeMinutes', 'static', 'exposure', 'patience', 'items'];

export type LineNote = 'no-effect' | 'backfire' | 'right-answer' | 'reveal' | 'skipped' | 'no-rule' | null;

/** One entry of the standoff's own log (Req 7.1). `from` / `to` are Reach steps before and after. */
export interface RoundLine {
  round: number;
  actor: 'you' | 'entity' | 'rider';
  /** The action id (you, rider) or the intent id (entity). */
  what: string;
  item: string | null;
  /** The rider id when the ride-along acted. */
  rider: string | null;
  /** The changes applied (Hold and Reach after the clamps). */
  delta: StandoffDelta;
  note: LineNote;
  from: number;
  to: number;
}

export interface OpenStandoff {
  entityId: string;
  where: string;
  source: StandoffSource;
  /** 1-based. */
  round: number;
  hold: number;
  holdMax: number;
  /** Steps left to the want; 0 is the last reach label (design D1). */
  reach: number;
  reachMax: number;
  /** Index of this round's intent in the entity's intents. */
  deckAt: number;
  /** Action ids played this round. */
  played: string[];
  answered: boolean;
  filming: boolean;
  actsTwice: boolean;
  skipIntent: boolean;
  /** This round's exposure (footage and stares), for the picture. */
  exposure: number;
  wantKnown: boolean;
  lines: RoundLine[];
}

export interface PlanFlags {
  revealWant: boolean;
  answersAsk: boolean;
  filming: boolean;
  actsTwice: boolean;
  skipIntent: boolean;
  /** The action has a once-per-night limit and was used. */
  limitUsed: boolean;
  rightAnswer: boolean;
}

/** What a card or an intent will do, from the one function that applies it (design D2). */
export interface Plan {
  refused: string | null;
  /** What it costs the player (negative meters, items, patience). */
  cost: StandoffDelta;
  /** What it does (Hold, Reach, meters). */
  effect: StandoffDelta;
  /** Tape minutes filmed into a clip (FILM). Its exposure is the clip's, not Static now (design D5). */
  footage: number;
  flags: PlanFlags;
  /** The ending it would cause, if any. */
  ends: StandoffOutcome | null;
  note: LineNote;
  /** Data paths per changed key, for the run's log. */
  src: Partial<Record<StandoffDeltaKey, string[]>>;
}

/** What the player can pay with (from the run state). */
export interface Wallet {
  cassette: boolean;
  tapeMinutes: number;
  battery: number;
  /** Why the camera can't record now, or null. */
  cantRecord: string | null;
  nerve: number;
  inventory: Readonly<Record<string, number>>;
  rider: { id: string; patience: number; max: number } | null;
  /** Action ids with a once-per-night limit already used on this entity tonight. */
  usedTonight: readonly string[];
}

export interface StandoffEnv {
  rules: StandoffRules;
  entityId: string;
  block: EntityStandoff;
  items: readonly Item[];
  riders: readonly Rider[];
  exposureToStatic: number;
}

export function zeroDelta(): StandoffDelta {
  return { hold: 0, reach: 0, nerve: 0, battery: 0, tapeMinutes: 0, static: 0, exposure: 0, patience: 0, items: 0 };
}

export function isZero(d: StandoffDelta): boolean {
  return DELTA_KEYS.every((k) => d[k] === 0);
}

export function noFlags(): PlanFlags {
  return { revealWant: false, answersAsk: false, filming: false, actsTwice: false, skipIntent: false, limitUsed: false, rightAnswer: false };
}
