// The camera bag (spec inventory-loot; docs/UI_HAUNTING.md "Inventory" and "Looting a container"): the open bag seen
// through the viewfinder: worn compartments with masking-tape labels (hands, pockets, belt, backpack) and, on the right,
// the drawer or body being searched, or the van stash. Every move is a kit Command (`moveItem`, `takeAll`, `useItem`);
// this file only draws the kit's placements and turns keys and clicks into Commands. Keyboard: arrows/WASD move the
// focus brackets, E or Enter lifts and drops, R turns the lifted item, G takes everything from the open container,
// U uses the item under the brackets (G takes all: T stays the live/tape switch), Tab jumps to the next compartment, I or Esc closes. The mouse clicks a cell,
// or drags an item to a cell (task 18). A cursed tape twitches and hums while the bag is open; "reduce flashing" stills
// the twitch and the searching dots. Every number is `game.json` `bagView`.
import Phaser from 'phaser';
import {
  bagConfig,
  bagGrid,
  cameraPlacement,
  carriedWeight,
  footprint,
  hotspotById,
  loadOf,
  LOOSE,
  placementAt,
  shapesOf,
  themeColour,
  VAN,
  type BagConfig,
  type GridSpec,
  type Stowed,
  type Area,
  type Theme,
} from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import type { OsdPart } from '../stage/osd-draw.ts';
import { OutlinedText } from '../stage/outlined-text.ts';
import { loopSfx, queueSfx } from '../stage/sfx.ts';
import { settings } from '../save/settings.ts';
import { getManifests } from '../assets/manifests.ts';
import type { LiveRun } from './live-run.ts';
import { camcorderConfig } from './sandbox-data.ts';

/**
 * What the bag needs from its scene (the Area's parts fit; the Dusk scene passes its own, spec van-hq D3): the run, a
 * layer to draw in, OSD parts to hide, the caption to clear, and the area (only to open a searched container).
 */
export interface BagHost {
  ctx: LiveRun['ctx'];
  run: LiveRun;
  camcorder: { world: Phaser.GameObjects.Layer; hideOsd(parts: readonly OsdPart[]): void };
  hud: { showCaption(text: string, x: number, top: number): void };
  setup: { area: Area } | null;
}

const view = gameData.bagView;
const CELL = view.cell;
const T = view.timing;
const TAPE = view.tape;
type Pos = readonly [number, number];
const AT = view.at as unknown as Record<string, Pos>;

export const itemKey = (id: string): string => `item-${id}`;

/** Queues the item pictures (Scene.preload); the bag draws them at one cell per slot. */
export function preloadItemImages(scene: Phaser.Scene, items: readonly { id: string; image?: string }[]): void {
  for (const it of items) if (it.image && !scene.textures.exists(itemKey(it.id))) scene.load.image(itemKey(it.id), assetUrls.url(`items/${it.image}`));
}

export function unloadItemImages(scene: Phaser.Scene, items: readonly { id: string }[]): void {
  for (const it of items) if (scene.textures.exists(itemKey(it.id))) scene.textures.remove(itemKey(it.id));
}

interface Box {
  grid: GridSpec;
  x: number;
  y: number;
  label: string;
}

export class AreaBag {
  private readonly scene: Phaser.Scene;
  private readonly parts: BagHost;
  private readonly bag: BagConfig | null;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly fg: Phaser.GameObjects.Graphics;
  private readonly images: Phaser.GameObjects.Image[] = [];
  private readonly texts: OutlinedText[] = [];
  private readonly title: OutlinedText;
  private readonly info: OutlinedText;
  private readonly hints: OutlinedText;
  private readonly sub: OutlinedText;
  private readonly col: Record<string, number>;
  /** Cursed tape item ids (entities' combat.cursedTape). */
  private readonly cursed: Set<string>;
  private boxes: Box[] = [];
  private open: string | null = null;
  private caption = '';
  private shown = false;
  /** Focus: the compartment index and the cell. */
  private focus = { box: 0, x: 0, y: 0 };
  /** The lifted unit: where it came from (the kit moves it on the drop) and its turn. */
  private held: { p: Stowed; rot: boolean } | null = null;
  private dirty = true;
  private readonly onKey: (e: KeyboardEvent) => void;
  private readonly onDown: (p: Phaser.Input.Pointer) => void;
  private readonly onUp: (p: Phaser.Input.Pointer) => void;
  /** A drag in progress: the cell the pointer went down on (task 18). */
  private drag: { box: number; x: number; y: number } | null = null;
  /** The cursed tapes' hum while the bag is open (task 18). */
  private hum: Phaser.Sound.BaseSound | null = null;
  /** A refusal line shown under the info line until the next change. */
  private note = '';

  constructor(scene: Phaser.Scene, parts: BagHost, theme: Theme) {
    this.scene = scene;
    this.parts = parts;
    this.bag = bagConfig(parts.ctx.data);
    this.cursed = new Set(parts.ctx.data.entity.entities.map((e) => e.combat?.cursedTape).filter((t): t is string => typeof t === 'string'));
    const c = view.colours as Record<string, string>;
    this.col = Object.fromEntries(Object.entries(c).map(([k, v]) => [k, themeColour(theme, v)]));
    const world = parts.camcorder.world;
    this.g = scene.add.graphics();
    this.fg = scene.add.graphics();
    world.add(this.g);
    const font = camcorderConfig.osd.fonts.label;
    const big = camcorderConfig.osd.fonts.text;
    const text = (f: string, scale: number, colour = this.col['text'] ?? 0): OutlinedText => new OutlinedText(scene, world, f, scale, colour, this.col['outline'] ?? 0);
    this.title = text(big, 2);
    this.sub = text(font, 2);
    this.info = text(big, 2);
    this.hints = text(font, 2);
    world.add(this.fg);
    this.onKey = (e) => this.key(e);
    this.onDown = (p) => this.pointerDown(p.x, p.y);
    this.onUp = (p) => this.pointerUp(p.x, p.y);
    // The hum is queued with the bag (spec inventory-loot task 18; the Area may have it already for the lights).
    try {
      if (queueSfx(scene, getManifests().audio, view.hum.sfx)) scene.load.start();
    } catch {
      // No manifests (a bare test scene): no hum.
    }
    this.setVisible(false);
  }

  isOpen(): boolean {
    return this.shown;
  }

  /** The open container (a searched world container, `van`) or null; and its caption. */
  openWith(container: string | null, caption = '', searchedMinutes = 0): void {
    if (!this.bag) return;
    // Just searched: the drawer's contents show after a beat, with the minutes it took (docs/UI_HAUNTING.md).
    this.searching = searchedMinutes;
    this.searchUntil = searchedMinutes > 0 ? this.scene.time.now + T.searchBeat : 0;
    this.open = container;
    this.caption = caption;
    this.held = null;
    this.note = '';
    this.layout();
    // Focus on the open container when there is one (that is why it was opened).
    this.focus = { box: container ? this.boxes.length - 1 : this.boxes.findIndex((b) => b.grid.id === 'backpack'), x: 0, y: 0 };
    if (this.focus.box < 0) this.focus.box = 0;
    this.shown = true;
    this.dirty = true;
    this.setVisible(true);
    window.addEventListener('keydown', this.onKey);
    this.scene.input.on(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    this.scene.input.on(Phaser.Input.Events.POINTER_UP, this.onUp);
    this.parts.camcorder.hideOsd(['viewLabel']);
    // The area's caption (a knock, a look) would sit over the bag: it goes.
    this.parts.hud.showCaption('', 0, 0);
  }

  close(): void {
    if (!this.shown) return;
    this.shown = false;
    // The scene's press queue saw the same key (I or Esc): it must not act on it this frame.
    this.swallow = 1;
    this.held = null;
    this.setVisible(false);
    window.removeEventListener('keydown', this.onKey);
    this.scene.input.off(Phaser.Input.Events.POINTER_DOWN, this.onDown);
    this.scene.input.off(Phaser.Input.Events.POINTER_UP, this.onUp);
    this.drag = null;
    this.setHum(false);
    this.parts.camcorder.hideOsd([]);
  }

  /** The open container id, for the test hook. */
  container(): string | null {
    return this.shown ? this.open : null;
  }

  /** True once after the bag closed: the press that closed it is not for the scene (it is used up by asking). */
  swallowing(): boolean {
    if (this.swallow === 0) return false;
    this.swallow--;
    return true;
  }

  private swallow = 0;

  /** Redraws after a kit change (call each frame, after the presses; draws only when something changed). */
  frame(): void {
    this.swallow = 0;
    if (!this.shown) return;
    const s = this.parts.run.state();
    const still = settings().reduceFlashing;
    if (this.scene.time.now < this.searchUntil + 100 && this.scene.time.now - this.lastTwitch > T.searchTwitch) {
      this.lastTwitch = this.scene.time.now;
      this.dirty = true;
    }
    // A cursed tape in view keeps the bag redrawing (it twitches) and hums; with reduce flashing it only hums.
    const cursed = this.cursedShown();
    this.setHum(cursed);
    if (cursed && !still && this.scene.time.now - this.lastTwitch > T.twitch) {
      this.lastTwitch = this.scene.time.now;
      this.dirty = true;
    }
    const sig = `${s.bag.length}|${s.stash.length}|${this.open ? (s.explore.containers[this.open]?.length ?? -1) : ''}|${s.clockSec ?? 0}|${s.activeCassette ?? ''}`;
    if (sig !== this.lastSig) {
      this.lastSig = sig;
      this.dirty = true;
    }
    if (this.dirty) this.draw();
  }

  private lastSig = '';
  private lastTwitch = 0;
  private searching = 0;
  private searchUntil = 0;

  /** The hum on or off (it starts once, stops when no cursed tape is in view or the bag closes). */
  private setHum(on: boolean): void {
    if (on && !this.hum && this.scene.cache.audio.exists(view.hum.sfx)) this.hum = loopSfx(this.scene, view.hum.sfx);
    else if (!on && this.hum) {
      this.hum.stop();
      this.hum.destroy();
      this.hum = null;
    }
  }

  /** Whether the hum plays now (the test hook). */
  humming(): boolean {
    return this.hum !== null;
  }

  private cursedShown(): boolean {
    const s = this.parts.run.state();
    const has = (l: readonly Stowed[]): boolean => l.some((p) => this.cursed.has(p.item));
    return has(s.bag) || (this.open === VAN && has(s.stash)) || (this.open !== null && has(s.explore.containers[this.open] ?? []));
  }

  destroy(): void {
    this.close();
    this.g.destroy();
    this.fg.destroy();
    for (const i of this.images) i.destroy();
    for (const t of [...this.texts, this.title, this.info, this.hints, this.sub]) t.destroy();
  }

  // ---- layout and drawing ----

  private layout(): void {
    const bag = this.bag;
    if (!bag) return;
    this.boxes = [];
    for (const c of bag.containers) {
      const at = AT[c.id];
      const grid = bagGrid(bag, c.id);
      if (at && grid) this.boxes.push({ grid, x: at[0], y: at[1], label: c.label });
    }
    const open = this.open;
    const at = AT['open'];
    if (open && at) {
      if (open === VAN) {
        const grid = bagGrid(bag, VAN);
        if (grid) this.boxes.push({ grid, x: at[0], y: at[1], label: bag.van.label });
      } else {
        const area = this.parts.setup?.area;
        const h = area ? hotspotById(area, open) : null;
        if (h?.search) this.boxes.push({ grid: { id: open, cols: h.search.grid[0], rows: h.search.grid[1], hand: false, small: false }, x: at[0], y: at[1], label: open.replace(/-/g, ' ').toUpperCase() });
      }
    }
  }

  private listFor(id: string): readonly Stowed[] {
    const s = this.parts.run.state();
    if (id === VAN) return s.stash;
    // The camera slot: the cassette in the camcorder (the kit's active cassette), never a bag unit (task 14).
    if (this.boxes.some((b) => b.grid.id === id && b.grid.camera === true)) {
      const cam = cameraPlacement(s, this.parts.ctx);
      return cam ? [cam] : [];
    }
    if (id === LOOSE || this.bag?.containers.some((c) => c.id === id)) return s.bag;
    return s.explore.containers[id] ?? [];
  }

  private setVisible(v: boolean): void {
    this.g.setVisible(v);
    this.fg.setVisible(v);
    for (const i of this.images) i.setVisible(false);
    for (const t of [...this.texts, this.title, this.info, this.hints, this.sub]) if (!v) t.hide();
  }

  private image(n: number): Phaser.GameObjects.Image {
    let img = this.images[n];
    if (!img) {
      img = this.scene.add.image(0, 0, '__DEFAULT').setOrigin(0.5, 0.5);
      this.parts.camcorder.world.add(img);
      this.parts.camcorder.world.bringToTop(this.fg);
      this.images[n] = img;
    }
    return img;
  }

  private label(n: number): OutlinedText {
    let t = this.texts[n];
    if (!t) {
      t = new OutlinedText(this.scene, this.parts.camcorder.world, camcorderConfig.osd.fonts.label, 2, this.col['tapeText'] ?? 0, this.col['tape'] ?? 0);
      this.texts[n] = t;
    }
    return t;
  }

  private draw(): void {
    this.dirty = false;
    const g = this.g;
    const fg = this.fg;
    const col = this.col;
    const data = this.parts.ctx.data;
    const shapes = shapesOf(data);
    const s = this.parts.run.state();
    g.clear();
    fg.clear();
    const { width, height } = this.scene.scale;
    g.fillStyle(col['backdrop'] ?? 0, 1).fillRect(0, 0, width, height);
    let img = 0;
    let lab = 0;
    const place = (p: Stowed, x0: number, y0: number, hand: boolean): void => {
      const item = data.items.items.find((i) => i.id === p.item);
      if (!item) return;
      // In a hand a wide item stands upright.
      const rot = hand ? item.slots[0] > item.slots[1] : p.rot;
      const [w, h] = hand ? (rot ? [item.slots[1], item.slots[0]] : [item.slots[0], item.slots[1]]) : footprint(p, shapes);
      const i = this.image(img++);
      const key = itemKey(item.id);
      i.setTexture(this.scene.textures.exists(key) ? key : '__DEFAULT');
      i.setAngle(rot ? 90 : 0);
      // A cursed tape twitches in its slot and stains the cells around it (docs/UI_HAUNTING.md: it leaks Static).
      const cursed = this.cursed.has(item.id);
      const twitch = cursed && !settings().reduceFlashing;
      const jx = twitch ? Math.floor(Math.random() * 3) - 1 : 0;
      const jy = twitch ? Math.floor(Math.random() * 3) - 1 : 0;
      i.setPosition(Math.round(x0 + p.x * CELL + (w * CELL) / 2) + jx, Math.round(y0 + p.y * CELL + (h * CELL) / 2) + jy);
      if (cursed) stain(this.g, x0 + p.x * CELL, y0 + p.y * CELL, w * CELL, h * CELL, this.col['held'] ?? 0, view.stainSpecks);
      i.setVisible(true);
    };
    for (const b of this.boxes) {
      const w = b.grid.cols * CELL;
      const h = b.grid.rows * CELL;
      // The compartment: worn fabric with stitched seams between cells.
      g.fillStyle(col['compartment'] ?? 0, 1).fillRect(b.x, b.y, w, h);
      g.fillStyle(col['seam'] ?? 0, 1);
      if (!b.grid.hand) {
        for (let cx = 1; cx < b.grid.cols; cx++) for (let yy = b.y + 2; yy < b.y + h - 2; yy += 6) g.fillRect(b.x + cx * CELL, yy, 1, 3);
        for (let cy = 1; cy < b.grid.rows; cy++) for (let xx = b.x + 2; xx < b.x + w - 2; xx += 6) g.fillRect(xx, b.y + cy * CELL, 3, 1);
      }
      g.fillRect(b.x, b.y, w, 1).fillRect(b.x, b.y + h - 1, w, 1).fillRect(b.x, b.y, 1, h).fillRect(b.x + w - 1, b.y, 1, h);
      // Masking tape with the marker label, stuck on the top edge.
      const t = this.label(lab++);
      t.show(b.grid.camera === true ? this.cameraLabel(b.label) : b.label, b.x + TAPE.textDx, b.y + TAPE.textDy);
      g.fillStyle(col['tape'] ?? 0, 1).fillRect(b.x + 2, b.y + TAPE.dy, t.width() + TAPE.padX, TAPE.height);
      const hidden = b.grid.id === this.open && this.scene.time.now < this.searchUntil;
      if (!hidden) for (const p of this.listFor(b.grid.id)) if (p.c === b.grid.id && p !== this.held?.p) place(p, b.x, b.y, b.grid.hand);
      if (b.grid.id !== 'left-hand' && b.grid.id !== 'right-hand' && this.listFor(b.grid.id).every((p) => p.c !== b.grid.id) && b === this.boxes[this.boxes.length - 1] && this.open && this.open !== VAN) {
        const e = this.label(lab++);
        e.show(String(view.labels.nothing), b.x + (view.nothingAt[0] ?? 0), b.y + (view.nothingAt[1] ?? 0));
      }
    }
    // Loose units (no room when they arrived): a row under the open side.
    const loose = s.bag.filter((p) => p.c === LOOSE);
    if (loose.length > 0) {
      const t = this.label(lab++);
      const [lx, ly] = view.loose as unknown as Pos;
      t.show(String(view.labels.loose), lx + TAPE.textDx, ly + TAPE.textDy);
      loose.forEach((p, n) => place({ ...p, x: n, y: 0, rot: false }, lx, ly, true));
    }
    for (let n = img; n < this.images.length; n++) this.images[n]?.setVisible(false);
    for (let n = lab; n < this.texts.length; n++) this.texts[n]?.hide();
    // Focus brackets (the viewfinder corners as the focus ring) and the lifted item.
    const b = this.boxes[this.focus.box];
    if (b) {
      const held = this.held;
      const item = held ? data.items.items.find((i) => i.id === held.p.item) : null;
      const [fw, fh] = b.grid.hand ? [b.grid.cols, b.grid.rows] : item ? (held?.rot ? [item.slots[1], item.slots[0]] : [item.slots[0], item.slots[1]]) : [1, 1];
      const x = b.x + (b.grid.hand ? 0 : this.focus.x) * CELL;
      const y = b.y + (b.grid.hand ? 0 : this.focus.y) * CELL;
      const c = held ? (col['held'] ?? 0) : (col['cursor'] ?? 0);
      const bp = view.bracket.pad;
      corners(fg, x - bp, y - bp, fw * CELL + 2 * bp, fh * CELL + 2 * bp, view.bracket.arm, c);
      if (held && item) {
        const i = this.image(img++);
        i.setTexture(this.scene.textures.exists(itemKey(item.id)) ? itemKey(item.id) : '__DEFAULT');
        i.setAngle(held.rot ? 90 : 0);
        i.setPosition(Math.round(x + (fw * CELL) / 2), Math.round(y + (fh * CELL) / 2));
        i.setVisible(true);
        this.parts.camcorder.world.bringToTop(i);
      }
    }
    // Title, the open container's caption, the item under the focus, the weight and the hints.
    const [tx, ty] = view.title as unknown as Pos;
    this.title.show(String(view.labels.title), tx, ty, 'center');
    const [ix, iy] = view.info as unknown as Pos;
    // The open container's caption (the body's close-up text), under its compartment, unless it only repeats the label.
    const open = this.boxes[this.boxes.length - 1];
    const cap = this.caption.toUpperCase();
    const showCap = this.open !== null && open !== undefined && cap !== open.label && cap !== '';
    const searchingNow = this.scene.time.now < this.searchUntil;
    // The dots run; with reduce flashing they stand still (the minutes stay).
    const dots = settings().reduceFlashing ? '...' : '.'.repeat(1 + (Math.floor(this.scene.time.now / T.dots) % 3));
    const subText = searchingNow ? `${view.labels.searching}${dots} ${this.searching} ${view.labels.min}` : showCap ? cap : '';
    const [ox, oy] = AT['open'] ?? [0, 0];
    this.sub.show(subText, open?.x ?? ox, (open?.y ?? oy) + (open?.grid.rows ?? 0) * CELL + view.subGap);
    const under = this.underFocus();
    const kg = carriedWeight(s, data);
    const load = this.bag ? loadOf(kg, this.bag) : 'light';
    const hiddenUnder = under !== null && under.c === this.open && this.scene.time.now < this.searchUntil;
    const name = this.held ? (data.items.items.find((i) => i.id === this.held?.p.item)?.name ?? '') : under && !hiddenUnder ? (data.items.items.find((i) => i.id === under.item)?.name ?? '') : '';
    const limit = this.bag?.carry.limit ?? 0;
    const tag = load === 'full' ? ` ${view.labels.full}` : load === 'heavy' ? ` ${view.labels.heavy}` : '';
    this.info.show(`${name.toUpperCase()}${name ? '   ' : ''}${view.labels.kg} ${kg.toFixed(1)} / ${limit}${tag}`, ix, iy);
    this.hints.show(this.note || String(this.open === VAN ? view.labels.vanHints : view.labels.hints), ix, iy + 32);
  }

  /** The camera's tape label: its name and the minutes left on the cassette in it. */
  private cameraLabel(label: string): string {
    const s = this.parts.run.state();
    const tape = s.cassettes.find((c) => c.id === s.activeCassette);
    return tape ? `${label} ${Math.floor(tape.minutesLeft)} ${view.labels.min}` : `${label} ${view.labels.empty}`;
  }

  // ---- input ----

  private underFocus(): Stowed | null {
    const b = this.boxes[this.focus.box];
    if (!b) return null;
    const list = this.listFor(b.grid.id);
    if (b.grid.hand) return list.find((p) => p.c === b.grid.id) ?? null;
    return placementAt(list, b.grid.id, this.focus.x, this.focus.y, shapesOf(this.parts.ctx.data));
  }

  private key(e: KeyboardEvent): void {
    const k = e.code;
    const move = (dx: number, dy: number): void => {
      const b = this.boxes[this.focus.box];
      if (!b) return;
      const nx = this.focus.x + dx;
      const ny = this.focus.y + dy;
      if (b.grid.hand || nx < 0 || ny < 0 || nx >= b.grid.cols || ny >= b.grid.rows) this.jump(dx, dy);
      else this.focus = { box: this.focus.box, x: nx, y: ny };
      this.note = '';
      this.dirty = true;
    };
    let used = true;
    if (k === 'ArrowLeft' || k === 'KeyA') move(-1, 0);
    else if (k === 'ArrowRight' || k === 'KeyD') move(1, 0);
    else if (k === 'ArrowUp' || k === 'KeyW') move(0, -1);
    else if (k === 'ArrowDown' || k === 'KeyS') move(0, 1);
    else if (k === 'Tab') {
      this.focus = { box: (this.focus.box + 1) % Math.max(1, this.boxes.length), x: 0, y: 0 };
      this.dirty = true;
    } else if (k === 'KeyE' || k === 'Enter' || k === 'Space') this.act();
    else if (k === 'KeyR' && this.held) {
      this.held.rot = !this.held.rot;
      this.dirty = true;
    } else if (k === 'KeyG') this.takeAll();
    else if (k === 'KeyU') this.use();
    else if ((k === 'KeyB' || k === 'KeyM') && this.open === VAN) this.tape(k === 'KeyB' ? 'burnTape' : 'sellTape');
    else if (k === 'KeyI' || k === 'Escape') {
      if (this.held) {
        this.held = null;
        this.dirty = true;
      } else this.close();
    } else used = false;
    if (used) e.preventDefault();
  }

  /** To the nearest compartment in that direction (by the centres). */
  private jump(dx: number, dy: number): void {
    const from = this.boxes[this.focus.box];
    if (!from) return;
    const cx = from.x + (from.grid.hand ? 0 : this.focus.x) * CELL + CELL / 2;
    const cy = from.y + (from.grid.hand ? 0 : this.focus.y) * CELL + CELL / 2;
    let best = -1;
    let bestD = Infinity;
    this.boxes.forEach((b, i) => {
      if (i === this.focus.box) return;
      const bx = Math.max(b.x, Math.min(cx, b.x + b.grid.cols * CELL - 1));
      const by = Math.max(b.y, Math.min(cy, b.y + b.grid.rows * CELL - 1));
      const ddx = bx - cx;
      const ddy = by - cy;
      if ((dx !== 0 && Math.sign(ddx) !== dx) || (dy !== 0 && Math.sign(ddy) !== dy)) return;
      const d = Math.abs(ddx) + Math.abs(ddy) * 1.2;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    if (best < 0) return;
    const b = this.boxes[best] as Box;
    const x = b.grid.hand ? 0 : Math.max(0, Math.min(b.grid.cols - 1, Math.floor((cx - b.x) / CELL)));
    const y = b.grid.hand ? 0 : Math.max(0, Math.min(b.grid.rows - 1, Math.floor((cy - b.y) / CELL)));
    this.focus = { box: best, x, y };
  }

  /** The compartment and cell under a point, or null. */
  private cellAt(px: number, py: number): { box: number; x: number; y: number } | null {
    const i = this.boxes.findIndex((b) => px >= b.x && py >= b.y && px < b.x + b.grid.cols * CELL && py < b.y + b.grid.rows * CELL);
    if (i < 0) return null;
    const b = this.boxes[i] as Box;
    return { box: i, x: b.grid.hand ? 0 : Math.floor((px - b.x) / CELL), y: b.grid.hand ? 0 : Math.floor((py - b.y) / CELL) };
  }

  /** Pointer down on a cell: drops the lifted item there, or lifts the one there (a drag starts). */
  private pointerDown(px: number, py: number): void {
    const at = this.cellAt(px, py);
    if (!at) return;
    this.focus = at;
    const lifting = this.held === null;
    this.act();
    this.drag = lifting && this.held !== null ? at : null;
  }

  /** Pointer up: a drag that ended on another cell drops there; on the same cell it was a click (still lifted). */
  private pointerUp(px: number, py: number): void {
    const from = this.drag;
    this.drag = null;
    if (!from || !this.held) return;
    const at = this.cellAt(px, py);
    if (!at || (at.box === from.box && at.x === from.x && at.y === from.y)) return;
    this.focus = at;
    this.act();
  }

  /** E: lift the unit under the focus, or drop the lifted one here (the kit decides). */
  private act(): void {
    const b = this.boxes[this.focus.box];
    if (!b) return;
    this.dirty = true;
    const held = this.held;
    if (!held) {
      const p = this.underFocus();
      // The tape in the camera comes out only when another cassette goes in (the kit's rule; said before lifting).
      if (p && b.grid.camera === true) this.note = String(view.labels.cameraKeeps);
      else if (p) this.held = { p, rot: p.rot };
      return;
    }
    const tx = b.grid.hand ? 0 : this.focus.x;
    const ty = b.grid.hand ? 0 : this.focus.y;
    const ok = this.parts.run.send({ type: 'moveItem', item: held.p.item, from: held.p.c, fx: held.p.x, fy: held.p.y, to: b.grid.id, tx, ty, rot: b.grid.hand ? false : held.rot });
    if (ok) {
      this.held = null;
      this.note = '';
    } else this.note = this.lastRefusal();
  }

  private takeAll(): void {
    if (!this.open) return;
    if (!this.parts.run.send({ type: 'takeAll', from: this.open })) this.note = this.lastRefusal();
    this.dirty = true;
  }

  private use(): void {
    const p = this.underFocus();
    if (!p) return;
    if (!this.parts.run.send({ type: 'useItem', itemId: p.item })) this.note = this.lastRefusal();
    this.dirty = true;
  }

  /** In the van: burn (B) or sell (M) the cursed tape under the brackets (spec finishers C). */
  private tape(type: 'burnTape' | 'sellTape'): void {
    const p = this.underFocus();
    if (!p || !this.cursed.has(p.item)) return;
    // The tape under the brackets: in the stash or carried (spec inventory-loot task 17).
    const from = p.c === VAN ? VAN : undefined;
    if (!this.parts.run.send({ type, itemId: p.item, ...(from ? { from } : {}) })) this.note = this.lastRefusal();
    this.dirty = true;
  }

  private lastRefusal(): string {
    const e = this.parts.run.log().at(-1);
    return e?.kind === 'error' ? String(e.numbers['reason'] ?? '').toUpperCase() : '';
  }

  /** The bag's view for the test hook. */
  view(): { open: boolean; container: string | null; focus: { box: string; x: number; y: number }; held: string | null; note: string; humming: boolean } {
    return {
      humming: this.humming(),
      open: this.shown,
      container: this.container(),
      focus: { box: this.boxes[this.focus.box]?.grid.id ?? '', x: this.focus.x, y: this.focus.y },
      held: this.held?.p.item ?? null,
      note: this.note,
    };
  }
}

/** Red specks in the cells around a cursed tape (hard pixels, a fixed pattern). */
function stain(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, colour: number, specks: number): void {
  g.fillStyle(colour, 1);
  for (let i = 0; i < specks; i++) {
    const t = (i * 37) % 100;
    const side = i % 4;
    const px = side === 0 ? x - 4 - (t % 6) : side === 1 ? x + w + 2 + (t % 6) : x + ((t * w) / 100);
    const py = side === 2 ? y - 4 - (t % 5) : side === 3 ? y + h + 2 + (t % 5) : y + ((t * h) / 100);
    g.fillRect(Math.round(px), Math.round(py), 2, 2);
  }
}

/** Viewfinder-style corner brackets around a rect (1 px, hard edges). */
function corners(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number, arm: number, colour: number): void {
  g.fillStyle(colour, 1);
  for (const [cx, cy, sx, sy] of [
    [x, y, 1, 1],
    [x + w - 1, y, -1, 1],
    [x, y + h - 1, 1, -1],
    [x + w - 1, y + h - 1, -1, -1],
  ] as const) {
    g.fillRect(sx > 0 ? cx : cx - arm + 1, cy, arm, 2);
    g.fillRect(cx - (sx > 0 ? 0 : 1), sy > 0 ? cy : cy - arm + 1, 2, arm);
  }
}
