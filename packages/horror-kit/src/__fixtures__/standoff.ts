// Standoff test helpers: the fixture lesser horror (`drifter`), a full wallet and an open standoff.
import type { StandoffWords } from '../data/standoff-types.ts';
import type { KitData, Rider } from '../data/types.ts';
import { openStandoff } from '../standoff/open.ts';
import type { OpenStandoff, StandoffEnv, Wallet } from '../standoff/types.ts';
import { fixtureData } from './kit-data.ts';

/** Riders with every standoff skill (the fixture file has only `ace`). */
export const STANDOFF_RIDERS: Rider[] = [
  { id: 'doc', name: 'Doc Hale', role: 'Medic', skill: { standoff: { nerve: 2 } }, leavesIf: 'x', line: 'Breathe.' },
  { id: 'ace', name: 'Ace', role: 'Driver', skill: { standoff: { reach: 1 } }, leavesIf: 'x', line: 'Go.' },
  { id: 'ham', name: 'Ham', role: 'Radio', skill: { standoff: { skipIntent: true } }, leavesIf: 'x', line: 'Static, static.' },
  { id: 'pal', name: 'Pal', role: 'Mechanic', skill: { van: 'fix' }, leavesIf: 'x', line: 'Easy.' },
];

/** The words of the standoff texts (a game keeps them in its game config). */
export const FIXTURE_WORDS: StandoffWords = {
  title: 'STANDOFF',
  round: 'ROUND {n}',
  lesser: 'LESSER',
  wants: 'WANTS',
  wantUnknown: '???',
  hold: 'HOLD',
  holdHint: '0 = THEY LEAVE',
  reach: 'REACH',
  reachHint: 'AT THE {last} THEY GET WHAT THEY WANT',
  next: 'THEIR NEXT MOVE',
  then: 'THEN: {intent}',
  log: 'LOG',
  you: 'YOU',
  actions: 'YOUR ACTIONS',
  perRound: '{n} PER ROUND',
  endRound: 'ENTER - END ROUND',
  back: 'ENTER - BACK',
  played: 'PLAYED',
  noEffect: 'NO EFFECT',
  noRule: 'NO RULE YET',
  cost: { tapeMinutes: '{n} TAPE MIN', battery: '{n}% BATT', nerve: '{n} NERVE', item: 'ITEM X{n}', patience: 'PATIENCE {left}/{max}', free: 'FREE', oncePerNight: 'ONCE / NIGHT' },
  effect: {
    hold: 'HOLD {n}',
    reach: 'REACH {n}',
    exposure: 'EXPOSURE {n}',
    static: 'STATIC {n}',
    nerve: 'NERVE {n}',
    patience: 'PATIENCE {n}',
    ifShy: '{effect} IF SHY',
    answer: 'ANSWER IT',
    right: 'RIGHT: HOLD {n}',
    caught: 'CAUGHT: REACH {n}',
    reveal: 'LEARN THE WANT',
    twice: 'THEY ACT TWICE',
    skip: 'SKIP THEIR MOVE',
    ends: 'ENDS IT',
    follow: 'THEY FOLLOW YOU',
    nextStart: 'NEXT: REACH {n}',
    ifUnanswered: "IF YOU DON'T ANSWER: {effect}",
    ifFilming: 'IF YOU FILM: {effect}',
  },
  outcomes: { gone: 'GONE', following: 'FOLLOWING', inside: 'INSIDE', 'got-want': 'GOT IT' },
  meters: { nerve: 'NERVE', static: 'STATIC', battery: 'BATT', tape: 'TAPE' },
};

export function fixtureEnv(data: KitData = fixtureData(), entityId = 'drifter'): StandoffEnv {
  const entity = data.entity.entities.find((e) => e.id === entityId);
  if (!entity?.standoff) throw new Error(`no standoff block for ${entityId}`);
  return { rules: data.standoff, entityId, block: entity.standoff, items: data.items.items, riders: STANDOFF_RIDERS, exposureToStatic: data.game.meters.static.exposureToStatic };
}

export function fixtureWallet(over: Partial<Wallet> = {}): Wallet {
  return { cassette: true, tapeMinutes: 30, battery: 100, cantRecord: null, nerve: 10, inventory: { flare: 1, chalk: 1, map: 1, bell: 1 }, rider: null, usedTonight: [], ...over };
}

export function fixtureOpen(env: StandoffEnv = fixtureEnv(), over: Partial<OpenStandoff> = {}): OpenStandoff {
  return { ...openStandoff(env.entityId, env.block, env.rules, { where: 'door', source: 'area', following: false, wantKnown: false }), ...over };
}
