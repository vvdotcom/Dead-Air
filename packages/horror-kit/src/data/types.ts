// TypeScript shapes of the kit data roles. They mirror packages/horror-kit/schemas/*.schema.json;
// data reaches the systems only after validation against those schemas.
import type { EntityStandoff, ItemStandoff, KnockData, RiderStandoff, StandoffRules, StandoffScene, StandoffWords } from './standoff-types.ts';

export type { StandoffRules } from './standoff-types.ts';

export type Role =
  | 'game'
  | 'area'
  | 'entity'
  | 'puzzle'
  | 'standoff'
  | 'economy'
  | 'endings'
  | 'events'
  | 'items'
  | 'riders'
  | 'scanner'
  | 'upgrades'
  | 'home';

/** Roles a run needs; each must have exactly one data file. */
export const DATA_ROLES: readonly Role[] = [
  'game',
  'area',
  'entity',
  'puzzle',
  'standoff',
  'economy',
  'endings',
  'events',
  'items',
  'riders',
  'scanner',
  'upgrades',
];

/** `HH:MM`, 24-hour. */
export type ClockTime = string;

export type MeterScope = 'night' | 'pack' | 'cassette' | 'run' | 'area';

export interface GameConfig {
  title: string;
  resolution: Record<string, unknown>;
  theme: string;
  nights: number;
  nightScaling?: Record<string, number>;
  clock: {
    start: ClockTime;
    end: ClockTime;
    gameSecondsPerRealSecond: number;
    priceDropFrom: ClockTime;
    priceDropPerHour: number;
  };
  start: {
    cash: number;
    gasGallons: number;
    batteryPacks: number;
    cassettes: number;
    cassetteMinutes: number;
    nerve: number;
    static: number;
    conscience: number;
  };
  rent: { amount: number; dueAtDawnOfNight: number };
  signal: {
    bars: { highway: number; vanWithRoofAntenna: number; vanWithout: number; areaDefault: number };
    neededFor: Record<string, number>;
    noServiceSound: string;
    highwayDetour: { minutes: number; miles: number };
    spotWalkSeconds: number;
  };
  meters: {
    nerve: { min: number; max: number; scope: MeterScope; atMin: string };
    battery: {
      min: number;
      max: number;
      scope: MeterScope;
      drainPerSecond: { recording: number; light: number; shot: number };
      atMin: string;
    };
    tape: { min?: number; scope: MeterScope; atMin: string; samplesPerSecond: number };
    gas: { min?: number; scope: MeterScope; drivePerMile: number; idlePer10Min: number; atMin: string };
    static: {
      min: number;
      max: number;
      scope: MeterScope;
      atMax: string;
      thresholds: { at: number; effect: string }[];
      exposurePerEntityMinute: number;
      exposureToStatic: number;
    };
    conscience: { min: number; max: number; scope: MeterScope };
    /** House power (spec farmhouse-v2); a game without it keeps the meter at 0. */
    power?: { min: number; max: number; scope: MeterScope; atMin: string };
  };
  noise: { walk: number; run: number; recordPerSecond: number; talk: number; decayPerSecond: number; max: number };
  /** gasStation: the pump on the road (spec night-loop): shop is the economy shop key it sells, each stop takes minutes. */
  van: { idleChargePer10Min: number; tankGallons: number; gasStation?: { shop: string; minutes: number } };
  confrontation: { escape: { static: number }; banishDefault: { static: number } };
  dateStamp: DateStampConfig;
  /** Read by exploration; optional so a game without exploration still validates. */
  player?: PlayerConfig;
  explore?: ExploreConfig;
  /** Spec combat: the fight rules (docs/COMBAT_AND_LOOT_DESIGN.md B). */
  combat?: CombatRules;
  /** The Standoff screen's words (spec standoff); the layout is the game's. */
  standoff?: { labels: StandoffWords; [key: string]: unknown };
}

/** The camcorder date stamp (tokens MMM, DD, YYYY, h, hh, mm, AM; the rest is literal). */
export interface DateStampConfig {
  format: string;
  /** `MMM.DD YYYY`: the date of night 1. */
  start: string;
  glitchYear: string;
  glitchFromStatic: number;
  /** Odds (0–100) that a game second of footage prints `glitchYear`, once Static ≥ `glitchFromStatic`. */
  glitchPercent: number;
}

export interface ParkingSpot {
  id: string;
  walkSeconds: number;
  vanVisits: string | null;
  spotlight: string | null;
}

export interface SignalSpot {
  where: string;
  bars: number;
  walkSeconds?: number;
  /** Where the spot is on the area's background, [x, y, w, h]. */
  rect?: readonly number[];
  /** The room the spot is in (exploration); else `where` when it names a room. */
  room?: string;
}

/** A text widget of the camcorder OSD: `at` is left/top, or right/top for right-aligned widgets. */
export interface OsdText {
  at: readonly [number, number];
  font: 'label' | 'text';
  scale: number;
}

/** `game.json` `camcorder.osd` (spec camcorder-view, design 11.1). */
export interface OsdConfig {
  fonts: { label: string; text: string };
  colours: { line: string; dim: string; empty: string; danger: string; dangerHi: string; outline: string };
  brackets: { inset: number; arm: number; thickness: number };
  rec: { dot: readonly [number, number]; dotRadius: number; coreRadius: number; text: OsdText };
  battery: { rect: readonly number[]; nub: readonly [number, number]; inset: number; lowFraction: number; blinkSeconds: number };
  tapeLeft: OsdText;
  counter: OsdText;
  viewLabel: OsdText;
  nerve: { at: readonly [number, number]; cell: readonly [number, number]; gap: number; border: number };
  signal: { at: readonly [number, number]; bars: number; barWidth: number; barStep: number; gap: number; labelGap: number; font: 'label' | 'text'; scale: number; outline?: number };
  stamp: { at: readonly [number, number]; font: 'label' | 'text'; scale: number; lineGap: number; outline: number; separator: string };
  footer: OsdText;
  tapeTop: { play: readonly [number, number]; playSize: number; text: OsdText; speed: OsdText; counter: OsdText };
  labels: { rec: string; live: string; liveFooter: string; /** The live footer while the B/W setting is on (liveFooter when absent). */ liveFooterMono?: string; play: string; speed: string; tapeFooter: string; min: string; bars: string; noService: string };
}

/** `game.json` `camcorder` (spec camcorder-view). */
export interface CamcorderConfig {
  recordHeldFraction: number;
  /** True: the live view maps every colour onto the mono ramp (the B/W setting). False or absent: live keeps the colours. */
  liveMono?: boolean;
  scanlines: { period: number };
  /** maxLitOnly: lit-only patches the shader takes (spec farmhouse-v2); 1 when absent. */
  light: { maxPools: number; maxLitOnly?: number };
  tape: {
    tracking: { sheet: string; anim: string; pxPerSecond: number; alpha: number };
    static: { sheet: string; anim: string; alphaByLevel: readonly number[] };
    burst: { alpha: number; seconds: number };
  };
  osd: OsdConfig;
}

export interface Area {
  id: string;
  name: string;
  background: { live: unknown; tape?: string } & Record<string, unknown>;
  ambience?: string;
  call?: { code: string; text: string };
  main?: string;
  lesser?: string[];
  omen?: string;
  parking?: ParkingSpot[];
  drive?: { minutes: number; miles: number };
  signal?: SignalSpot[];
  chain?: string;
  eventsPerDrive?: number;
  interactables?: Interactable[];
  /** Exploration (spec exploration): rooms, where the player starts, entities standing in rooms, fixed light pools. */
  rooms?: Room[];
  entry?: { room: string; x: number; facing: 'left' | 'right' };
  placements?: Placement[];
  lights?: LightPoolData[];
  /** House power (spec farmhouse-v2): the fuse panel, the breaker and the room lights. */
  power?: AreaPower;
  /** The area's sound keys by role (audio.json keys), loaded with the area. */
  sfx?: Record<string, string>;
  /** Lit-only patches (spec farmhouse-v2): background colours drawn only where light falls, live view only. */
  litOnly?: LitOnlyData[];
}

/** `areas.json` `litOnly[]`: a rect of a room's screen, the palette keys that need light, the key drawn instead. */
export interface LitOnlyData {
  room: string;
  rect: readonly number[];
  colours: readonly string[];
  hidden: string;
  note?: string;
}

/** `areas.json` `power`: the panel interactable, its fuse slots, the house power and the room-light pool look. */
export interface AreaPower {
  panel: string;
  fuse: { item: string; slots: number; blown: number };
  start: number;
  drainPerLitRoomPerSecond: number;
  roomLight: { ramp: string; strip: number };
  note?: string;
}

export type ExitKind = 'stairs' | 'ladder' | 'door' | 'van';

/** An exit of a room. No kind: a passage, walked through. A kind: taken with a key at `x`, arriving at `landing`. */
export interface Exit {
  to?: string;
  kind?: ExitKind;
  x?: number;
  landing?: number;
  prop?: string;
  requires?: string;
  /** Item that unlocks 
equires here (spec farmhouse-v2). */
  key?: string;
  /** explore.labels key of the prompt instead of the kind's (spec farmhouse-v2). */
  label?: string;
}

export interface Room {
  id: string;
  rect?: readonly number[] | null;
  floor?: number;
  walk?: readonly number[];
  background?: string | { live: string; tape?: string };
  ambience?: string;
  /** A dark end (spec farmhouse-v2): from x to the edge, and the eyes in the tape art [x0, x1, y]. */
  end?: { from: number; eyes?: readonly number[]; note?: string };
  exits: Exit[];
}

export interface Placement {
  entity: string;
  room: string;
  x: number;
  facing: 'left' | 'right';
  live: Record<string, unknown> | null;
  /** Spec tower: it fights when the player comes within `reach` px (the fight's `where` is the room). */
  /** `on`: what opens it inside reach (walking in, the interact key under `prompt`, or after its wake animation). */
  fight?: { reach: number; where?: string; on?: 'reach' | 'interact' | 'wake'; prompt?: string };
  /** How it looks in this room when that is not the entity's own sprite. */
  look?: { sprite: string; idle: string; wake?: string };
  /** Spec tower: it walks between span[0] and span[1] at `speed` px/s; `lunge` px nearer after a blackout. */
  patrol?: { span: [number, number]; speed: number; lunge?: number };
}

/** A light pool as data (the render `LightPool` shape, before the renderer reads it). */
export interface LightPoolData {
  ramp: string;
  strip?: number;
  circle?: readonly number[];
  rect?: readonly number[];
  cone?: { x: number; y: number; angleDeg: number; halfAngleDeg: number; length: number };
  note?: string;
}

/** `game.json` `player`, the parts the kit reads. */
export interface PlayerConfig {
  sheet: string;
  facing: 'left' | 'right';
  walkPxPerSecond: number;
  runPxPerSecond?: number;
  /** [left, top, width, height] from the feet. */
  figure?: readonly number[];
  /** [dx, dy] of the lens from the feet, in the sheet's facing. */
  lens?: readonly number[];
  walkRecordBackFacing?: 'left' | 'right';
  anims: Record<string, string>;
}

/** `game.json` `explore` (spec exploration). */
export interface ExploreConfig {
  start: { seed: number; call: string; parking: string; buy?: { key: string; qty: number }[] };
  reachPx: number;
  /**
   * width/height: what is filmed (clipped to the room). frame: the fixed size of the drawn corners (the filmed rect's
   * when absent). framed: the corners' colour while an entity is in shot.
   */
  viewfinder: { width: number; height: number; arm: number; thickness: number; frame?: { width: number; height: number }; colours: { rec: string; idle: string; framed?: string } };
  cameraLight: { ramp: string; strip: number; halfAngleDeg: number; length: number; heldFraction: number };
  prompt: { font: 'label' | 'text'; scale: number; gap?: number; colour: string; outline: string };
  caption: { font: 'label' | 'text'; scale: number; seconds: number; colour: string; outline: string };
  inspect: { scale: number; backdrop: string; hideOsd?: ('viewLabel' | 'battery')[] };
  carried: { at: readonly number[]; cell: number; gap: number; showSeconds: number; font: 'label' | 'text'; scale: number; colour: string };
  labels: Record<string, string>;
  /** Hiding (spec farmhouse-v2 Req 9.4): Noise and Nerve lost per clock step while hidden. */
  hide?: { noisePerSecond: number; nervePerSecond: number };
}

/**
 * A scene object of an area. `live` / `tape` are a description string or an object (`count`, `rects`, ...);
 * a missing `live` means the object is only on tape. Other keys (room, step, inspect, audio) are for the scene.
 */
export interface Interactable {
  id: string;
  live?: unknown;
  tape?: unknown;
  rect?: readonly number[] | null;
  circle?: readonly number[];
  /** A lesser horror met here, and its cue (spec standoff). */
  standoff?: string;
  knock?: KnockData;
  [key: string]: unknown;
}

export interface AreaFile {
  areas: Area[];
}

export interface Banish {
  requiresChain: string;
  action: string;
  clip?: string | null;
  static?: number;
  conscience?: number;
}

export interface Entity {
  id: string;
  name: string;
  kind: 'main' | 'lesser' | 'omen';
  areas?: string[];
  origin: string;
  sprite: string;
  /** [left, top, width, height] of the visible sprite from its feet. */
  figure?: readonly number[];
  rule?: { type: string };
  shot?: { durationSeconds: number; qualityPerSecondFramed: number; atLens: string; banish?: Banish };
  standoff?: EntityStandoff;
  standoffScene?: StandoffScene;
  /** Pictures by where the standoff opens (e.g. `van`); the others use `standoffScene` (spec farmhouse-v2 D13). */
  standoffScenes?: Record<string, StandoffScene>;
  /** Spec combat: the horror's body parts, intent deck and rules; entities with it are fought instead of stood off. */
  combat?: EntityCombat;
}

/** Spec combat B.6, B.7 (docs/COMBAT_AND_LOOT_DESIGN.md). */
export interface EntityCombat {
  /** Portrait folder under assets/combat (parts.json and its layers). */
  portrait: string;
  parts: Record<string, number>;
  deck: string[];
  lightShy?: boolean;
  saltWeak?: boolean;
  /** Its parts can only be hit while you film. */
  aimOnlyFilmed?: boolean;
  /** It advances only on turns you are not filming. */
  advancesUnfilmed?: boolean;
  /** The camera light hurts it. */
  lightHurts?: boolean;
  /** HP taken off every part when the fight opens in a lit room. */
  litRoomMinus?: number;
  /** The starting band by where the fight opens (0 FAR .. 3 GRAPPLED). */
  start: Record<string, number>;
  /** The fight background by where it opens. */
  backgrounds: Record<string, string>;
  /** The item a capture makes (spec finishers C). */
  cursedTape?: string;
  /** What its spirit lends you when you POSSESS yourself with its tape, and the weakness that comes with it. */
  possession?: { powers: string[]; weakness: 'light' | 'litRoom' };
  /**
   * A person the horror is inside (a possessed host). Destroy any
   * part and she can't be saved: the horror is ENRAGED (no CAPTURE, its strikes x `enrage.strike`). Wear her down to
   * BROKEN with every part left and CAPTURE frees her: `rider` joins the ride-alongs. FINISH or EXORCISE and she is gone.
   */
  host?: { name: string; rider: string; enrage: { strike: number } };
  /**
   * What its tape lends you when you PLAY it instead of selling it (the tape is used up): its own rule, turned on
   * the horrors you meet next, for `fights` fights. `name` is shown on the OSD. Effects: `openBand` (the fight opens
   * at least this near), `skipFirst` (its first intents fail), `unseenDown` (with the camera down its intents can't
   * find you), `freeLight` (the light costs no battery). `eyes`: the theme colour of its eyes on the OSD.
   */
  tapeRule?: TapeRule;
}

export interface TapeRule {
  name: string;
  text: string;
  fights: number;
  eyes: string;
  openBand?: number;
  skipFirst?: number;
  unseenDown?: boolean;
  freeLight?: boolean;
}

/**
 * A companion's part in a fight (riders.json `skill.fight`): her turn comes after yours. `pips`: her nerve a fight;
 * `acts`: what she can do (lure, hold, pull), each with its cost in pips and the bands it works at (0 FAR .. 3
 * GRAPPLED); `readsLies`: the shown intent never lies while she is there.
 */
export interface RiderFight {
  pips?: number;
  readsLies?: boolean;
  acts?: Partial<Record<'lure' | 'hold' | 'pull', { cost: number; bands: number[] }>>;
}

/** An item as a weapon (spec combat B.3, B.5). reach: the bands it works at [from, to]. */
export interface WeaponData {
  hit: number;
  damage: number;
  damageTwoHanded?: number;
  bleed?: number;
  reach: readonly number[];
  twoHanded?: boolean;
  thrown?: boolean;
  /** Damage times this on a light-shy horror. */
  lightShy?: number;
  /** Damage times this on a salt-weak horror. */
  salt?: number;
}

/** game.json `combat` (spec combat). */
export interface CombatRules {
  bands: string[];
  fists: WeaponData;
  hit: { smallPart: number; brokenArm: number; lowNerve: number; lowNerveAt: number; hold: number; litRoom: number; min: number; max: number };
  smallParts: string[];
  partWeights: Record<string, number>;
  light: { battery: number; hurts: number };
  grappleEscape: number;
  player: Record<string, number>;
  strike: number;
  bleed: number;
  headlessMiss: number;
  eyeIntents: string[];
  /** priceBonusPerPoint: a fight clip sells for x(1 + footage x this) (spec combat task 21). */
  footage: { bands: number[]; destroyed: number; brokenArm: number; secondsPerTurn: number; priceBonusPerPoint?: number };
  reel: { max: number; costs: Record<string, number> };
  painkillerTurns: number;
  brokenAt: number;
  /** Goo on the lens after a strike up close: hit chance minus `hit`, footage times `footage`, until wiped. */
  goo?: { hit: number; footage: number };
  /** Possession by a cursed tape's spirit (spec finishers): turns rolled minTurns..maxTurns (the minimum + escalate per use). */
  possession?: { minTurns: number; maxTurns: number; nerve: number; static: number; escalate: number; weaknessDamage: number; shadowDamage: number };
  /** Spec finishers (docs/COMBAT_AND_LOOT_DESIGN.md C). */
  finishers?: {
    exorciseItems: string[];
    consumes: string[];
    exorciseStatic: number;
    captureTurns: number;
    captureDamage: number;
    leakPerNight: number;
    price: number;
    sellTo: string;
  };
}

export interface EntityFile {
  entities: Entity[];
}

export type ClueType = 'tape-visual' | 'frame-step' | 'slow' | 'reverse' | 'audio-only';

/** A clue found only in playback: `source` seen (or heard, when `tool` has `audio`) with the tools of `tool` (`a+b`). */
export interface PuzzleClue {
  type: ClueType;
  source: string;
  tool: string;
}

export interface PuzzleStep {
  id: string;
  title: string;
  clue?: PuzzleClue | null;
  solve: string;
  unlocks: string;
}

export interface PuzzleFile {
  chains: { id: string; steps: PuzzleStep[] }[];
}

export type ClipCategory = 'ordinary' | 'entity-trimmed' | 'entity-kept' | 'main' | 'banish';

export const CLIP_CATEGORIES: readonly ClipCategory[] = ['ordinary', 'entity-trimmed', 'entity-kept', 'main', 'banish'];

export interface Buyer {
  id: string;
  name: string;
  reach?: string;
  buys: ClipCategory[];
  pricePerMinute: { ordinary?: number; entityTrimmed?: number; entityKept?: number };
  flat: { main?: number; banish?: number };
  staticMultiplier: number;
  deadline: ClockTime;
  priceDrops?: boolean;
  strengthensEntity?: boolean;
  liveFeed?: boolean;
  note?: string;
}

export interface Economy {
  buyers: Buyer[];
  sellRequires?: string;
  staticOnSell: { entityKeptPerMinute: number; mainFilmIt: number };
  staticOnBurn: { entityClipPerMinute: number };
  shop: Record<string, number>;
  actionMinutes: { trim: number; burn: number; sell: number };
}

export interface EndingWhen {
  rentPaid?: boolean;
  staticAtLeast?: number;
  staticBelow?: number;
  banishesAtLeast?: number;
  riderStayedAllNights?: boolean;
}

export interface Ending {
  id: string;
  when: EndingWhen;
  title?: string;
  text: string;
  card?: string;
  best?: boolean;
  modifier?: boolean;
  fallback?: boolean;
}

export interface EndingsFile {
  endings: Ending[];
}

export interface EffectSet {
  nerve?: number;
  gas?: number;
  static?: number;
  conscience?: number;
  cash?: number;
  exposure?: number;
  timeMinutes?: number;
  footageMinutes?: number;
  tapeConfiscated?: number;
  priceMultiplierTonight?: number;
  note?: string;
}

/** An effects object, `standoff:<entity>@<where>`, or `stranded`. */
export type Outcome = EffectSet | string;

export interface RoadOption {
  label: string;
  odds: number;
  requires?: string;
  success: Outcome;
  fail?: Outcome;
  riderReaction?: Record<string, 'leaves'>;
}

export interface RoadEvent {
  id: string;
  title: string;
  text: string;
  omen?: string;
  options: RoadOption[];
}

export interface EventsFile {
  roadEvents: RoadEvent[];
}

export interface Item {
  id: string;
  name: string;
  slots: [number, number];
  icon: string;
  price?: number;
  use?: Record<string, number | boolean> | string;
  standoff?: ItemStandoff;
  fixed?: boolean;
  /** kg (spec inventory-loot). */
  weight?: number;
  /** As a weapon (spec combat). */
  weapon?: WeaponData;
  image?: string;
}

/** A grid on the player (spec inventory-loot): a hand holds any one item; a small container takes 1x1 items only. */
export interface BagContainer {
  id: string;
  label: string;
  cols: number;
  rows: number;
  hand?: boolean;
  small?: boolean;
  /** The camera (spec inventory-loot Req 1.4): one slot, the cassette in the camcorder (the run's active cassette). */
  camera?: boolean;
  /** Reachable in a fight without opening the bag (spec inventory-loot Req 1.6: the belt); the hands always are. */
  quick?: boolean;
}

export interface BagConfig {
  containers: BagContainer[];
  /** Where arriving items go, in order. */
  fill: string[];
  carry: { limit: number; max: number; slowFactor: number };
  van: { label: string; cols: number; rows: number };
}

export interface LootTable {
  fixed?: string[];
  rolls: number;
  entries: { item: string | null; weight: number }[];
}

export interface ItemsFile {
  items: Item[];
  grid: { columns: number; rows: number; cell: number; origin: [number, number]; background: string };
  bag?: BagConfig;
  loot?: { tables: Record<string, LootTable> };
}

export interface Rider {
  id: string;
  name: string;
  role: string;
  skill: { standoff?: RiderStandoff; road?: { foresee?: boolean }; fight?: RiderFight; [key: string]: unknown };
  leavesIf: string;
  line: string;
  /** Freed from this entity (a capture of a horror with `host`): from then on always in the party, never picked. */
  recruitedFrom?: string;
}

export interface RidersFile {
  perNight: number;
  patience: number;
  riders: Rider[];
}

export interface ScannerFile {
  codes: Record<string, string>;
  ambientCalls: string[];
  staticCalls: Record<string, string>;
}

export interface Upgrade {
  id: string;
  name: string;
  slot: 'back' | 'roof' | 'dash';
  size?: [number, number];
  price: number;
  effect: Record<string, boolean | number | string>;
}

export interface UpgradesFile {
  perDusk: number;
  upgrades: Upgrade[];
}

/** What a home upgrade does (spec home-base): applied at every dusk, summed over the owned upgrades. */
export interface HomeEffect {
  staticAtDusk?: number;
  giveAtDusk?: Record<string, number>;
  cassetteAtDusk?: number;
  chargePacks?: boolean;
  upgradeDiscount?: number;
  ward?: boolean;
}

export interface HomeUpgrade {
  id: string;
  name: string;
  price: number;
  text?: string;
  effect: HomeEffect;
}

export interface HomeRoom {
  id: string;
  name: string;
  /** Dollars; 0 = owned from the start. */
  price: number;
  text?: string;
  upgrades: HomeUpgrade[];
}

/** The player's house (optional role `home`, spec home-base). */
export interface HomeData {
  rooms: HomeRoom[];
  knock?: { staticAtLeast: number; entity: string; ignoreNerve: number };
}

export interface KitData {
  game: GameConfig;
  area: AreaFile;
  entity: EntityFile;
  puzzle: PuzzleFile;
  standoff: StandoffRules;
  economy: Economy;
  endings: EndingsFile;
  events: EventsFile;
  items: ItemsFile;
  riders: RidersFile;
  scanner: ScannerFile;
  upgrades: UpgradesFile;
  /** Optional: a game without a house has none. */
  home?: HomeData;
}

/**
 * Where a shop key goes when bought: the gas meter, or an item id. `becomes` says the item is camera gear:
 * a battery pack (charged to its `use.battery`) or a blank cassette (`start.cassetteMinutes`). Supplied by the game.
 */
export type ShopBinding = { meter: 'gas' } | { item: string; becomes?: 'pack' | 'cassette' };
export type ShopBindings = Record<string, ShopBinding>;

/** Maps a data file name to its role. Supplied by the game. */
export type Manifest = Readonly<Record<string, Role>>;

export interface DataError {
  file: string;
  pointer: string;
  message: string;
}
