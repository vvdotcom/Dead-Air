// Every input to a run is a Command: player actions, debug actions and live clock ticks.
import { METER_IDS, type MeterId } from '../meters/bounds.ts';
import { isPose, type Pose } from '../explore/pose.ts';
import { PHASES, type Phase } from './state.ts';

export type Command =
  | { type: 'buy'; key: string; qty: number }
  | { type: 'buyUpgrade'; id: string }
  | { type: 'buyRoom'; id: string }
  | { type: 'buyHomeUpgrade'; id: string }
  | { type: 'moveIn'; rooms: string[]; upgrades: string[] }
  | { type: 'answerDoor' }
  | { type: 'pickRider'; id: string | null }
  | { type: 'pickCall'; areaId: string }
  | { type: 'skipNight' }
  | { type: 'chooseOption'; eventId: string; index: number }
  | { type: 'refuel'; gallons: number }
  | { type: 'arrive' }
  | { type: 'park'; spotId: string }
  | { type: 'explore'; minutes: number }
  | { type: 'record'; minutes: number; category: 'ordinary' | 'entity-kept'; entityId: string | null }
  | { type: 'walkToSpot'; where: string }
  | { type: 'walkFromSpot' }
  | { type: 'walkToVan' }
  | { type: 'walkToArea' }
  | { type: 'triggerLesser'; entityId: string; where?: string }
  | { type: 'setChainComplete'; value: boolean }
  | { type: 'confront' }
  | { type: 'resolveConfrontation'; choice: 'film' | 'banish' | 'escape' }
  | { type: 'useItem'; itemId: string; on?: string; at?: Pose; slot?: number }
  | { type: 'takeExit'; to: string; at: Pose }
  | { type: 'interact'; id: string; at: Pose }
  | { type: 'throwBreaker'; at: Pose }
  | { type: 'unlockExit'; to: string; at: Pose }
  | { type: 'search'; id: string; at: Pose }
  | { type: 'moveItem'; item: string; from: string; fx: number; fy: number; to: string; tx: number; ty: number; rot: boolean }
  | { type: 'takeAll'; from: string }
  | { type: 'startFight'; entityId: string; where: string }
  | { type: 'fightTurn'; move: string; main: string; target?: string; item?: string; companion?: string }
  | { type: 'leaveFight' }
  | { type: 'sellTape'; itemId: string; from?: string }
  | { type: 'burnTape'; itemId: string; from?: string }
  | { type: 'playTape'; itemId: string; from?: string }
  | { type: 'idle'; minutes: number }
  | { type: 'swapBattery' }
  | { type: 'swapCassette' }
  | { type: 'vanVisit' }
  | { type: 'trim'; clipId: string }
  | { type: 'burn'; clipId: string }
  | { type: 'sell'; clipId: string; buyerId: string }
  | { type: 'driveToHighway' }
  | { type: 'endNight' }
  | { type: 'goToDawn' }
  | { type: 'nextNight' }
  | { type: 'standoffOutcome'; outcome: string }
  | { type: 'standoffAct'; action: string; item?: string }
  | { type: 'standoffEndRound' }
  | { type: 'tick'; steps: number; record?: boolean; light?: boolean; at?: Pose; hide?: string }
  | { type: 'note'; text: string }
  | { type: 'debugJump'; phase: Phase }
  | { type: 'debugGrantItem'; itemId: string; qty: number }
  | { type: 'debugRiderLeaves'; riderId: string }
  | { type: 'debugMeter'; meter: MeterId; amount: number };

export type CommandType = Command['type'];
export type CommandOf<T extends CommandType> = Extract<Command, { type: T }>;

/** Commands that draw from the RNG: never previewed, so a Preview can't reveal a roll (Req 9.18). */
export const RNG_COMMANDS: readonly CommandType[] = ['pickCall', 'chooseOption', 'search', 'fightTurn'];

/** Commands allowed while a fight is open (spec combat). */
export const FIGHT_COMMANDS: readonly CommandType[] = ['fightTurn', 'leaveFight', 'note', 'debugJump', 'debugGrantItem', 'debugRiderLeaves', 'debugMeter'];

/** Commands allowed while a standoff is open (Req 9.4). */
export const STANDOFF_COMMANDS: readonly CommandType[] = ['standoffAct', 'standoffEndRound', 'standoffOutcome', 'note', 'debugJump', 'debugGrantItem', 'debugRiderLeaves', 'debugMeter'];

/** Commands that need an open standoff (spec standoff). */
export const OPEN_STANDOFF_COMMANDS: readonly CommandType[] = ['standoffAct', 'standoffEndRound', 'standoffOutcome'];

const DUSK: Phase[] = ['dusk'];
const AREA: Phase[] = ['area'];
const VAN: Phase[] = ['van'];
const VAN_OR_SELL: Phase[] = ['van', 'sell'];

/** Phases in which each Command is allowed ('any' = every phase). */
export const ALLOWED_IN: Record<CommandType, readonly Phase[] | 'any'> = {
  buy: DUSK,
  buyUpgrade: DUSK,
  // The house (spec home-base): bought, moved into and answered at dusk.
  buyRoom: DUSK,
  buyHomeUpgrade: DUSK,
  moveIn: DUSK,
  answerDoor: DUSK,
  pickRider: DUSK,
  pickCall: DUSK,
  skipNight: DUSK,
  chooseOption: ['drive'],
  // The gas station on the road (spec night-loop): the pump works at night.
  refuel: ['drive'],
  arrive: ['drive'],
  park: ['park'],
  explore: AREA,
  record: AREA,
  walkToSpot: AREA,
  walkFromSpot: AREA,
  walkToVan: AREA,
  triggerLesser: AREA,
  setChainComplete: AREA,
  confront: AREA,
  resolveConfrontation: ['confrontation'],
  useItem: ['area', 'van', 'sell'],
  takeExit: AREA,
  interact: AREA,
  throwBreaker: AREA,
  unlockExit: AREA,
  search: AREA,
  // Dusk: the van is parked at the motel, its stash is open (spec van-hq Req 5.2).
  moveItem: ['area', 'van', 'dusk'],
  takeAll: ['area', 'van', 'dusk'],
  startFight: ['area', 'van'],
  fightTurn: 'any',
  leaveFight: 'any',
  sellTape: ['van', 'sell', 'area'],
  burnTape: VAN_OR_SELL,
  playTape: ['van', 'sell', 'area'],
  idle: VAN,
  swapBattery: VAN,
  swapCassette: VAN,
  vanVisit: VAN,
  walkToArea: VAN,
  endNight: VAN,
  trim: VAN_OR_SELL,
  burn: VAN_OR_SELL,
  sell: VAN_OR_SELL,
  driveToHighway: VAN_OR_SELL,
  goToDawn: ['sell'],
  nextNight: ['dawn'],
  standoffOutcome: 'any',
  standoffAct: 'any',
  standoffEndRound: 'any',
  tick: ['area', 'van'],
  note: 'any',
  debugJump: 'any',
  debugGrantItem: 'any',
  debugRiderLeaves: 'any',
  debugMeter: 'any',
};

type FieldType =
  | 'string'
  | 'stringOrNull'
  | 'optionalString'
  | 'int'
  | 'number'
  | 'boolean'
  | 'optionalBoolean'
  | 'optionalInt'
  | 'meter'
  | 'phase'
  | 'category'
  | 'choice'
  | 'pose'
  | 'optionalPose'
  | 'stringList';

/** Payload fields of each Command, checked before a Command reaches a handler (Commands come from the UI). */
export const COMMAND_FIELDS: Record<CommandType, Record<string, FieldType>> = {
  buy: { key: 'string', qty: 'int' },
  buyUpgrade: { id: 'string' },
  buyRoom: { id: 'string' },
  buyHomeUpgrade: { id: 'string' },
  moveIn: { rooms: 'stringList', upgrades: 'stringList' },
  answerDoor: {},
  pickRider: { id: 'stringOrNull' },
  pickCall: { areaId: 'string' },
  skipNight: {},
  chooseOption: { eventId: 'string', index: 'int' },
  refuel: { gallons: 'int' },
  arrive: {},
  park: { spotId: 'string' },
  explore: { minutes: 'number' },
  record: { minutes: 'number', category: 'category', entityId: 'stringOrNull' },
  walkToSpot: { where: 'string' },
  walkFromSpot: {},
  walkToVan: {},
  walkToArea: {},
  triggerLesser: { entityId: 'string', where: 'optionalString' },
  setChainComplete: { value: 'boolean' },
  confront: {},
  resolveConfrontation: { choice: 'choice' },
  useItem: { itemId: 'string', on: 'optionalString', at: 'optionalPose', slot: 'optionalInt' },
  takeExit: { to: 'string', at: 'pose' },
  interact: { id: 'string', at: 'pose' },
  throwBreaker: { at: 'pose' },
  unlockExit: { to: 'string', at: 'pose' },
  search: { id: 'string', at: 'pose' },
  moveItem: { item: 'string', from: 'string', fx: 'int', fy: 'int', to: 'string', tx: 'int', ty: 'int', rot: 'boolean' },
  takeAll: { from: 'string' },
  startFight: { entityId: 'string', where: 'string' },
  fightTurn: { move: 'string', main: 'string', target: 'optionalString', item: 'optionalString', companion: 'optionalString' },
  leaveFight: {},
  sellTape: { itemId: 'string', from: 'optionalString' },
  burnTape: { itemId: 'string', from: 'optionalString' },
  playTape: { itemId: 'string', from: 'optionalString' },
  idle: { minutes: 'number' },
  swapBattery: {},
  swapCassette: {},
  vanVisit: {},
  trim: { clipId: 'string' },
  burn: { clipId: 'string' },
  sell: { clipId: 'string', buyerId: 'string' },
  driveToHighway: {},
  endNight: {},
  goToDawn: {},
  nextNight: {},
  standoffOutcome: { outcome: 'string' },
  standoffAct: { action: 'string', item: 'optionalString' },
  standoffEndRound: {},
  tick: { steps: 'int', record: 'optionalBoolean', light: 'optionalBoolean', at: 'optionalPose', hide: 'optionalString' },
  note: { text: 'string' },
  debugJump: { phase: 'phase' },
  debugGrantItem: { itemId: 'string', qty: 'int' },
  debugRiderLeaves: { riderId: 'string' },
  debugMeter: { meter: 'meter', amount: 'number' },
};

function fieldOk(type: FieldType, value: unknown): boolean {
  switch (type) {
    case 'string':
      return typeof value === 'string';
    case 'stringOrNull':
      return value === null || typeof value === 'string';
    case 'optionalString':
      return value === undefined || typeof value === 'string';
    case 'pose':
      return isPose(value);
    case 'optionalPose':
      return value === undefined || isPose(value);
    case 'stringList':
      return Array.isArray(value) && value.every((v) => typeof v === 'string');
    case 'int':
      return typeof value === 'number' && Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'optionalBoolean':
      return value === undefined || typeof value === 'boolean';
    case 'optionalInt':
      return value === undefined || (typeof value === 'number' && Number.isInteger(value));
    case 'meter':
      return typeof value === 'string' && (METER_IDS as readonly string[]).includes(value);
    case 'phase':
      return typeof value === 'string' && (PHASES as readonly string[]).includes(value);
    case 'category':
      return value === 'ordinary' || value === 'entity-kept';
    case 'choice':
      return value === 'film' || value === 'banish' || value === 'escape';
  }
}

/** Null when the value is a well-formed Command, else the reason it isn't. */
export function commandProblem(value: unknown): string | null {
  if (value === null || typeof value !== 'object') return 'not an object';
  const type = (value as { type?: unknown }).type;
  if (typeof type !== 'string' || !(type in COMMAND_FIELDS)) return `unknown command type ${JSON.stringify(type)}`;
  const fields = COMMAND_FIELDS[type as CommandType];
  for (const [name, fieldType] of Object.entries(fields)) {
    if (!fieldOk(fieldType, (value as Record<string, unknown>)[name])) return `field "${name}" must be ${fieldType}`;
  }
  return null;
}
