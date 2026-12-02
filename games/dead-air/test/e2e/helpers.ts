// Smoke test helpers: console watcher, the window.__deadair hook, and the data the test reads.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { expect, type Page } from '@playwright/test';
import type { LightPool, OsdModel } from '../../../../packages/horror-kit/src/index.ts';

export const screenshotsDir = fileURLToPath(new URL('../screenshots/', import.meta.url));

/** Console warnings that may be ignored. Empty: every entry needs a comment saying why (requirements D8). */
const ALLOWED: readonly RegExp[] = [];

/** Collects console errors and warnings and uncaught page errors (Req 11.3). */
export function watchConsole(page: Page): string[] {
  const problems: string[] = [];
  page.on('console', (m) => {
    if (m.type() !== 'error' && m.type() !== 'warning') return;
    const text = `${m.type()}: ${m.text()}`;
    if (!ALLOWED.some((re) => re.test(text))) problems.push(text);
  });
  page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
  return problems;
}

/** Minimal view of window.__deadair (the page's own type lives in src/dev/test-hook.ts). */
export interface Hook {
  scene(): string | null;
  ready(): boolean;
  fit(): { mode: string; deviceScale: number; integer: boolean; cssWidth: number; cssHeight: number; cssLeft: number; cssTop: number } | null;
  player(): { x: number; y: number; anim: string | null; flipX: boolean } | null;
  ambience(): string;
  camera(): { roundPixels: boolean; scrollX: number; scrollY: number } | null;
  errors(): string[];
  camcorder(): { view: 'live' | 'tape'; background: string; pools: number; loading: boolean; recording: boolean; staticLevel: number; osd: OsdModel; osdBounds: [number, number, number, number][]; burst: boolean; fx: { staticAlpha: number; trackingVisible: boolean }; osdHidden: string[] } | null;
  run(): { phase: string; clockSec: number | null; battery: number; tape: number; nerve: number; static: number; clips: number; deckRecording: boolean; staticThresholds: number } | null;
  area(): AreaView | null;
  standoff(): StandoffView | null;
  fight(): FightView | null;
  sale(): SaleView | null;
  dusk(): DuskView | null;
  drive(): DriveView | null;
  menu(): MenuView | null;
  sfx(): Record<string, number>;
  textures(): { count: number; bytes: number };
  textureExists(key: string): boolean;
}

/** Mirror of src/dev/test-hook.ts FightView. */
export interface FightView {
  open: boolean;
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

/** Mirror of src/dev/test-hook.ts SaleView. */
export interface SaleView {
  phase: string;
  rows: { clip: string; minutes: number; category: string; entity: string | null; offers: { buyer: string; ok: boolean; cents: number; staticAdded: number; text: string }[] }[];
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
  lowerThird: boolean;
  fax: boolean;
  ending: { id: string; title: string } | null;
}

/** Mirror of src/dev/test-hook.ts MenuView. */
export interface MenuView {
  scene: string;
  items: string[];
  selected: number;
  status: string;
  settings?: Record<string, unknown>;
  slots?: { slot: string; night: number | null; cash: number | null; damaged: boolean; backup: boolean }[];
}

export async function menu(page: Page): Promise<MenuView> {
  const m = await page.evaluate(() => window.__deadair?.menu() ?? null);
  if (!m) throw new Error('no menu reader');
  return m;
}

/** Waits for a menu scene by key. */
export async function waitForMenu(page: Page, scene: string): Promise<MenuView> {
  await page.waitForFunction((s) => window.__deadair?.menu()?.scene === s, scene, { timeout: 15_000 });
  return menu(page);
}

/** Mirror of src/dev/test-hook.ts DuskView. */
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

/** Mirror of src/dev/test-hook.ts DriveView. */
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

/** Mirror of src/dev/test-hook.ts AreaView. */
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
  armed: string[];
  flags: { following: string[]; inside: string[] };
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

/** Mirror of src/dev/test-hook.ts StandoffView. */
export interface StandoffView {
  entity: string;
  where: string;
  source: string;
  from: string;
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
  sheet: string | null;
  frame: number;
  lines: string[];
  outcome: string | null;
  ended: boolean;
  sfx: Record<string, number>;
}

export async function standoff(page: Page): Promise<StandoffView> {
  const s = await page.evaluate(() => window.__deadair?.standoff());
  if (!s) throw new Error('no standoff reader');
  return s;
}

/** Backs off from the open standoff (key 8 is BACK OFF in standoff.json), then Enter back to the Area scene. */
export async function backOff(page: Page): Promise<void> {
  await waitForStandoff(page);
  await page.keyboard.press('8');
  await expect.poll(async () => (await standoff(page)).ended).toBe(true);
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
}

/** Waits for the Standoff scene to be up with its reader. */
export async function waitForStandoff(page: Page): Promise<StandoffView> {
  await page.waitForFunction(() => window.__deadair?.scene() === 'standoff' && window.__deadair.standoff() !== null, null, { timeout: 10_000 });
  return standoff(page);
}

/** The farmhouse data the area test reads. */
export interface AreaNumbers {
  areas: {
    id: string;
    entry?: { room: string; x: number; facing: string };
    rooms?: { id: string; floor?: number; rect?: number[] | null; walk?: number[]; exits: { to?: string; kind?: string; x?: number; landing?: number; label?: string; key?: string; requires?: string }[] }[];
    parking?: { id: string; walkSeconds: number }[];
    interactables?: { id: string; room?: string; rect?: number[] | null; circle?: number[] }[];
  }[];
}

export const areaData = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/areas.json', import.meta.url)), 'utf8')) as AreaNumbers;

/** The centre x of an interactable of the start area (its rect, or its circle), from the data (spec farmhouse-v2 Req 2.5). */
export function hotspotX(id: string): number {
  const it = areaData.areas.find((a) => a.id === gameData.explore.start.call)?.interactables?.find((i) => i.id === id);
  if (it?.rect) return (it.rect[0] ?? 0) + Math.floor((it.rect[2] ?? 0) / 2);
  if (it?.circle) return it.circle[0] ?? 0;
  throw new Error(`no hotspot ${id} in the start area`);
}

declare global {
  interface Window {
    __deadair?: Hook;
  }
}

/** `query` e.g. `?fx=off` (hides the tape FX overlays for exact pixel checks of the filter). */
export async function openSandbox(page: Page, query = ''): Promise<void> {
  // The game opens on the Area scene (exploration Req 11.1); ?scene=sandbox opens the Sandbox.
  await page.goto(`/?scene=sandbox${query.replace(/^\?/, '&')}`);
  await page.waitForFunction(() => window.__deadair?.scene() === 'sandbox' && window.__deadair.ready(), null, { timeout: 30_000 });
}

/** Opens `/` (the Area scene) and waits for it. `query` e.g. `?fx=off`. */
export async function openArea(page: Page, query = ''): Promise<void> {
  await page.goto(`/${query}`);
  await page.waitForFunction(() => window.__deadair?.scene() === 'area' && window.__deadair.ready(), null, { timeout: 30_000 });
}

export interface GameNumbers {
  player: { walkPxPerSecond: number; runPxPerSecond: number; figure: number[]; lens: number[]; anims: Record<string, string> };
  explore: {
    start: { call: string; parking: string };
    reachPx: number;
    viewfinder: { width: number; height: number; frame: { width: number; height: number } };
    cameraLight: { heldFraction: number };
    caption: { seconds: number };
    inspect: { hideOsd: string[] };
    carried: { showSeconds: number };
    labels: Record<string, string>;
  };
  clock: { gameSecondsPerRealSecond: number };
  noise: { walk: number; run: number; recordPerSecond: number; decayPerSecond: number };
  sandbox: { debug: { staticStep: number; nerveStep: number }; backgrounds: { id: string; live: string; tape: string | null; groundY: number; lights: LightPool[] }[] };
  camcorder: { liveMono?: boolean; scanlines: { period: number }; tape: { static: { alphaByLevel: number[] }; burst: { seconds: number } } };
  meters: { battery: { max: number; drainPerSecond: { recording: number; light: number } } };
}

export const gameData = JSON.parse(readFileSync(fileURLToPath(new URL('../../data/game.json', import.meta.url)), 'utf8')) as GameNumbers;

export async function area(page: Page): Promise<AreaView> {
  const a = await page.evaluate(() => window.__deadair?.area());
  if (!a) throw new Error('no area reader');
  return a;
}

/** Holds a direction (and Shift to run) until the feet pass x, then lets go. */
export async function walkTo(page: Page, x: number, run = true): Promise<void> {
  const start = (await area(page)).x;
  if (Math.abs(start - x) <= 4) return;
  const key = x < start ? 'a' : 'd';
  if (run) await page.keyboard.down('Shift');
  await page.keyboard.down(key);
  await expect
    .poll(async () => {
      const now = (await area(page)).x;
      return key === 'a' ? now <= x + 4 : now >= x - 4;
    }, { timeout: 15_000, intervals: [20] })
    .toBe(true);
  await page.keyboard.up(key);
  if (run) await page.keyboard.up('Shift');
}

/** Waits for the Fight scene (spec combat) to be up with its portrait loaded. */
export async function waitForFight(page: Page): Promise<void> {
  await page.waitForFunction(() => window.__deadair?.scene() === 'fight' && window.__deadair.fight()?.ready === true, null, { timeout: 15_000 });
}

/** In a fight: BACK OFF until FAR, then FLEE; Enter back to the Area scene (the fight's way of "backing off"). */
export async function fleeFight(page: Page): Promise<void> {
  await waitForFight(page);
  const fight = () => page.evaluate(() => window.__deadair?.fight());
  const turn = async (...keys: string[]): Promise<void> => {
    const before = (await fight())?.turn ?? 0;
    for (const k of keys) await page.keyboard.press(k);
    await page.keyboard.press('Enter');
    await expect.poll(async () => ((await fight())?.turn ?? 0) > before || (await fight())?.outcome !== null).toBe(true);
  };
  for (let i = 0; i < 10 && (await fight())?.band !== 'FAR' && (await fight())?.outcome === null; i++) await turn('2', 'w');
  if ((await fight())?.outcome === null) await turn('5', 'w');
  await expect.poll(async () => (await fight())?.outcome).not.toBeNull();
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__deadair?.scene() === 'area');
}
