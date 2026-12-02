// window.__deadair: a read-only view for the smoke tests (requirements D7). Every member reads live objects when called;
// nothing runs per frame for the hook. The Area scene and the Sandbox register their reader on create and clear it on shutdown.
import type Phaser from 'phaser';
import type { Fit, OsdModel, View } from 'horror-kit';
import { bootErrors } from '../stage/boot-error.ts';
import { maybeStage } from '../stage/current-stage.ts';
import { sfxCounts } from '../stage/sfx.ts';

export type AmbienceState = 'none' | 'waiting' | 'playing' | 'error';

export interface PlayerView {
  x: number;
  y: number;
  anim: string | null;
  flipX: boolean;
}

/** What the camcorder shows (camcorder-view design 9.5); later tasks add members. */
export interface CamcorderView {
  view: View;
  background: string;
  pools: number;
  /** A background is loading (B and T wait for it). */
  loading: boolean;
  /** REC is lit (deck recording, or R down for a step that will record). */
  recording: boolean;
  staticLevel: number;
  osd: OsdModel;
  /** Rects that may hold colours outside the mono ramp in live view. */
  osdBounds: [number, number, number, number][];
  /** A static burst is showing. */
  burst: boolean;
  fx: { staticAlpha: number; trackingVisible: boolean };
  /** OSD parts hidden (spec standoff Req 11: LIVE and the battery while a close-up is open). */
  osdHidden: string[];
}

/** The Sandbox's kit run (camcorder-view design 9.5). */
export interface RunView {
  phase: string;
  clockSec: number | null;
  battery: number;
  tape: number;
  nerve: number;
  static: number;
  clips: number;
  deckRecording: boolean;
  /** Static threshold entries logged since the Sandbox started. */
  staticThresholds: number;
}

/** The Area scene (exploration design 6): where the player is and what the HUD shows. */
export interface AreaView {
  room: string;
  screen: string;
  x: number;
  facing: 'left' | 'right';
  role: string;
  gait: string;
  light: boolean;
  viewfinder: [number, number, number, number];
  viewfinderFrame: [number, number, number, number];
  exitPrompt: string | null;
  hotspotPrompt: string | null;
  caption: string | null;
  inspect: string | null;
  carried: { item: string; count: number }[];
  carriedVisible: boolean;
  card: string | null;
  crop: number;
  framed: string[];
  entitiesVisible: string[];
  events: Record<string, number>;
  log: { kind: string; text: string; numbers: Record<string, unknown> }[];
  inventory: Record<string, number>;
  taken: string[];
  location: { kind: string; spot: string | null };
  noise: number;
  pickupsVisible: string[];
  props: string[];
  ambienceKey: string | null;
  clipCategories: string[];
  /** Doors armed by a knock (spec standoff). */
  armed: string[];
  flags: { following: string[]; inside: string[] };
  /** House power (spec farmhouse-v2): the panel, the lit rooms, the level and the lit-room hum. */
  power: { fuseFixed: boolean; breakerOn: boolean; lit: string[]; level: number; humming: boolean };
  /** Unlocked exits, searched hotspots, the text close-up's caption and the hide spot (spec farmhouse-v2). */
  unlocked: string[];
  searched: string[];
  inspectText: string | null;
  hiding: string | null;
  /** The camera bag (spec inventory-loot): the screen, every carried unit, the stash, searched containers, kg. */
  bag: {
    open: boolean;
    container: string | null;
    focus: { box: string; x: number; y: number };
    held: string | null;
    note: string;
    kg: number;
    items: { item: string; c: string; x: number; y: number; rot: boolean }[];
    stash: { item: string; c: string; x: number; y: number; rot: boolean }[];
    containers: Record<string, { item: string; c: string; x: number; y: number; rot: boolean }[]>;
  };
}

/** The Standoff scene (spec standoff, Req 8.11). */
export interface StandoffView {
  entity: string;
  where: string;
  source: string;
  /** The scene it wakes when it ends. */
  from: string;
  /** The run's standoff is still open. */
  open: boolean;
  round: number;
  hold: number;
  holdMax: number;
  reach: number;
  reachLabel: string;
  wantKnown: boolean;
  intent: string;
  next: string;
  played: string[];
  cards: { action: string; key: string; label: string; cost: string; effect: string[]; state: string | null; item: string | null }[];
  /** The picture's sheet (by where it opened, spec farmhouse-v2 D13). */
  sheet: string | null;
  frame: number;
  /** The round lines in the panel's log. */
  lines: string[];
  outcome: string | null;
  ended: boolean;
  /** Sound effect plays per key since the page loaded. */
  sfx: Record<string, number>;
}

export interface SceneReader {
  player(): PlayerView | null;
  /** Only the Area scene has one. */
  area?(): AreaView;
  ambience(): AmbienceState;
  camcorder(): CamcorderView;
  run(): RunView;
  textureExists(key: string): boolean;
}

export interface DeadAirHook {
  version: 5;
  scene(): string | null;
  ready(): boolean;
  fit(): Fit | null;
  player(): PlayerView | null;
  ambience(): AmbienceState;
  camera(): { roundPixels: boolean; scrollX: number; scrollY: number } | null;
  errors(): readonly string[];
  camcorder(): CamcorderView | null;
  run(): RunView | null;
  area(): AreaView | null;
  /** The open Standoff scene, or null. */
  standoff(): StandoffView | null;
  /** The open Fight scene (spec combat), or null. */
  fight(): FightView | null;
  /** The open Sale scene (spec slice-check), or null. */
  sale(): SaleView | null;
  /** The Dusk scene (spec van-hq), or null. */
  dusk(): DuskView | null;
  /** The open menu screen (spec menus), or null. */
  menu(): MenuView | null;
  /** The Drive scene (spec highway), or null. */
  drive(): DriveView | null;
  /** Sound effect plays per key since the page loaded. */
  sfx(): Record<string, number>;
  /** Textures in the texture manager and their RGBA size in bytes (camcorder-view task 10 frame-time report). */
  textures(): { count: number; bytes: number };
  textureExists(key: string): boolean;
}

declare global {
  interface Window {
    __deadair?: DeadAirHook;
  }
}

let sandbox: SceneReader | null = null;
let standoff: (() => StandoffView | null) | null = null;
let fight: (() => FightView | null) | null = null;

/** The Fight scene (spec combat). */
export interface FightView {
  open: boolean;
  /** The portrait's pictures are in. */
  ready: boolean;
  band: string;
  turn: number;
  stance: string;
  shown: string;
  outcome: string | null;
  parts: Record<string, number>;
  body: Record<string, number>;
  reel: number;
  move: string;
  main: string;
  target: string;
  lines: string[];
}

/** The Sale scene (spec slice-check Req 4.3): the tape index, the dawn card and the ending. */
export interface SaleView {
  phase: string;
  rows: { clip: string; minutes: number; category: string; entity: string | null; offers: { buyer: string; ok: boolean; cents: number; staticAdded: number; text: string }[] }[];
  /** The selected row and buyer (indexes). */
  row: number;
  buyer: number;
  location: string;
  bars: number;
  canSell: boolean;
  cash: number;
  static: number;
  clock: string | null;
  status: string;
  report: { night: number; nights: number; last: boolean; sold: { buyer: string; clip: string; cents: number; staticAdded: number }[]; lost: number; cents: number; static: number; rentPaid: boolean | null } | null;
  /** What the dawn card shows besides the report. */
  lowerThird: boolean;
  fax: boolean;
  ending: { id: string; title: string } | null;
}

let sale: (() => SaleView | null) | null = null;

/** The Dusk scene (spec van-hq): the picked tab and its rows, the picks, cash, gas, the stash and the bag screen. */
export interface DuskView {
  phase: string;
  night: number;
  tab: string;
  row: number;
  rows: { id: string; text: string; dim: boolean }[];
  call: string | null;
  spot: string;
  cash: number;
  gas: number;
  upgrades: string[];
  inventory: Record<string, number>;
  stash: string[];
  status: string;
  bag: { open: boolean; container: string | null; focus: { box: string; x: number; y: number }; held: string | null; note: string } | null;
}

/** The Drive scene (spec highway): the van's progress, the dash, the omen, the event card and its result. */
export interface DriveView {
  phase: string;
  mode: 'station' | 'driving' | 'card' | 'result' | 'empty' | 'home' | 'away';
  progress: number;
  spot: string;
  clock: string;
  gas: number;
  miles: number;
  omen: string | null;
  mothman: boolean;
  event: { id: string; title: string; options: { label: string; odds: number; met: boolean; reason: string | null }[] } | null;
  result: { index: number; r: number; odds: number; success: boolean; text: string } | null;
  /** Gallons pumped at the station, not yet paid; the pump's refusal. */
  pending: number;
  status: string;
}

/** A menu screen (spec menus, save-load): title, pause, options, the tape shelf. */
export interface MenuView {
  scene: string;
  items: string[];
  selected: number;
  status: string;
  /** Options: the current settings. */
  settings?: Record<string, unknown>;
  /** The tape shelf: each slot. */
  slots?: { slot: string; night: number | null; cash: number | null; damaged: boolean; backup: boolean }[];
}

let menu: (() => MenuView | null) | null = null;

export function setMenuReader(reader: (() => MenuView | null) | null): void {
  menu = reader;
}

let dusk: (() => DuskView | null) | null = null;
let drive: (() => DriveView | null) | null = null;

export function setDuskReader(reader: (() => DuskView | null) | null): void {
  dusk = reader;
}

export function setDriveReader(reader: (() => DriveView | null) | null): void {
  drive = reader;
}

/** The Sale scene registers its reader on create and clears it on shutdown. */
export function setSaleReader(reader: (() => SaleView | null) | null): void {
  sale = reader;
}

/** The Fight scene registers its reader on create and clears it on shutdown. */
export function setFightReader(reader: (() => FightView | null) | null): void {
  fight = reader;
}

export function setSceneReader(reader: SceneReader | null): void {
  sandbox = reader;
}

/** The Standoff scene registers its reader on create and clears it on shutdown; the Area's stays set while it sleeps. */
export function setStandoffReader(reader: (() => StandoffView | null) | null): void {
  standoff = reader;
}

export function installTestHook(game: Phaser.Game): void {
  const activeScene = (): Phaser.Scene | null => game.scene.getScenes(true)[0] ?? null;
  const hook: DeadAirHook = {
    version: 5,
    scene: () => activeScene()?.sys.settings.key ?? null,
    ready: () => sandbox !== null,
    fit: () => maybeStage()?.fit() ?? null,
    player: () => sandbox?.player() ?? null,
    ambience: () => sandbox?.ambience() ?? 'none',
    camera: () => {
      const cam = activeScene()?.cameras.main;
      return cam ? { roundPixels: cam.roundPixels, scrollX: cam.scrollX, scrollY: cam.scrollY } : null;
    },
    errors: () => bootErrors(),
    camcorder: () => sandbox?.camcorder() ?? null,
    run: () => sandbox?.run() ?? null,
    area: () => sandbox?.area?.() ?? null,
    standoff: () => standoff?.() ?? null,
    fight: () => fight?.() ?? null,
    sale: () => sale?.() ?? null,
    dusk: () => dusk?.() ?? null,
    menu: () => menu?.() ?? null,
    drive: () => drive?.() ?? null,
    sfx: () => sfxCounts(),
    textures: () => {
      let count = 0;
      let bytes = 0;
      for (const key of game.textures.getTextureKeys()) {
        count++;
        for (const src of game.textures.get(key).source) bytes += src.width * src.height * 4;
      }
      return { count, bytes };
    },
    textureExists: (key) => sandbox?.textureExists(key) ?? false,
  };
  Object.defineProperty(window, '__deadair', { value: Object.freeze(hook), configurable: true });
}
