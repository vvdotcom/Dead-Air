// Data types of the standoff (spec standoff): `standoff.json`, an entity's `standoff` and `standoffScene` blocks, an
// item's and a rider's `standoff` blocks, and the words of the standoff texts (`game.json` `standoff.labels`).
// The keys are the closed vocabulary of `schemas/standoff.schema.json`.

export interface ActionCost {
  tapeMinutes?: number;
  battery?: number;
  nerve?: number;
  item?: number;
  patience?: number;
}

export interface ActionEffect {
  holdIfShy?: number;
  reachIfShy?: number;
  exposure?: number;
  footage?: boolean;
  revealWant?: boolean;
  holdIfRightAnswer?: number;
  answersAsk?: boolean;
  hold?: number;
  reach?: number;
  nerve?: number;
  ifKnown?: { hold?: number; reach?: number; nerve?: number };
  entityActsTwice?: boolean;
  end?: 'following';
  nextStartReach?: number;
}

export interface StandoffAction {
  id: string;
  key: string;
  label: string;
  cost: ActionCost;
  effect: ActionEffect | 'per-item' | 'per-rider';
  limit?: 'once-per-night-per-entity';
}

export interface IntentRule {
  reach?: number;
  hold?: number;
  ifUnanswered?: { nerve?: number; exposure?: number };
  ifFilming?: { nerve?: number; exposure?: number };
  riderPatience?: number;
}

export interface StandoffRules {
  actionsPerRound: number;
  /** Game minutes each round takes. */
  roundMinutes: number;
  actions: StandoffAction[];
  intents: Record<string, IntentRule>;
  outcomes: Record<string, string>;
}

/** What a lesser horror does with its want (a closed enum: schema + kit + tests + README). */
export type OnGet = 'inside' | 'battery-zero' | 'names-a-call' | 'camera-dropped';

export const ON_GET: readonly OnGet[] = ['inside', 'battery-zero', 'names-a-call', 'camera-dropped'];

export interface EntityStandoff {
  hold: number;
  /** Positions from the farthest to the want. */
  reach: string[];
  /** Index into `reach` where it starts (0 = the farthest). */
  startReach?: number;
  short: string;
  want: { text: string; rightAnswer: string; onGet: OnGet };
  shy?: { film?: boolean; light?: boolean };
  lines?: Record<string, string>;
  intents: string[];
  lieWorksOnce?: boolean;
  tapeTruth?: string;
}

export interface StandoffScene {
  sheet: string;
  image: string;
  size: [number, number];
  sfx: string;
  advance?: string;
  note?: string;
}

export interface ItemStandoff {
  holdAll?: number;
  reach?: number;
  lure?: boolean;
  answers?: string;
  holdIfRightAnswer?: number;
}

export interface RiderStandoff {
  nerve?: number;
  reach?: number;
  skipIntent?: boolean;
  /** She was one of them: tonight's horror's want is known from the first round (a freed host). */
  knowsWant?: boolean;
}

/** An interactable's knock (the standoff's cue in an area). */
export interface KnockData {
  outside: string;
  sfx: string;
  caption: string;
}

/** `game.json` `standoff.labels`: every word the standoff texts use. `{n}` is a signed number. */
export interface StandoffWords {
  title: string;
  round: string;
  lesser: string;
  wants: string;
  wantUnknown: string;
  hold: string;
  holdHint: string;
  reach: string;
  reachHint: string;
  next: string;
  then: string;
  log: string;
  you: string;
  actions: string;
  perRound: string;
  endRound: string;
  back: string;
  played: string;
  noEffect: string;
  noRule: string;
  cost: { tapeMinutes: string; battery: string; nerve: string; item: string; patience: string; free: string; oncePerNight: string };
  effect: {
    hold: string;
    reach: string;
    exposure: string;
    static: string;
    nerve: string;
    patience: string;
    ifShy: string;
    answer: string;
    right: string;
    caught: string;
    reveal: string;
    twice: string;
    skip: string;
    ends: string;
    follow: string;
    nextStart: string;
    ifUnanswered: string;
    ifFilming: string;
  };
  outcomes: Record<string, string>;
  meters: { nerve: string; static: string; battery: string; tape: string };
}
