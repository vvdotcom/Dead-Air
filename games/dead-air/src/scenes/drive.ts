// The Drive scene (spec highway): the van drives across Highway 9 (`bg_highway.png`, boot set) in `driveView.seconds`;
// the dash strip shows the clock, the gas and the miles moving toward the kit's cost of the drive (charged at `arrive`,
// D1). At `stopAt` the van stops for tonight's road event: a card with the kit's real odds; a number key or a click
// sends `chooseOption`, the card shows the roll and what it did, Enter drives on. A road standoff runs over the sleeping
// scene; stranded goes to the dawn card. When tonight's omen is the Mothman he perches on a pole ahead. Arriving sends
// `arrive`, then `park` at the spot picked at dusk, and starts the Area scene with the run.
import Phaser from 'phaser';
import { callArea, formatClock, sheetOf, themeColour, type RoadEvent as KitRoadEvent } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { getManifests } from '../assets/manifests.ts';
import { registerAnims } from '../assets/register-anims.ts';
import { setDriveReader, type DriveView } from '../dev/test-hook.ts';
import { playSfx, queueSfx, unloadSfx } from '../stage/sfx.ts';
import { loadTheme } from '../stage/theme.ts';
import { playableArea } from '../data/area-data.ts';
import { cardOptions, drawCard, resultText, type CardResult } from './drive-card.ts';
import { drawEmpty, drawStation } from './drive-stops.ts';
import { openPause } from './menus/pause-open.ts';
import type { LiveRun } from './live-run.ts';
import { SALE_SCENE } from './sale.ts';
import { fill, inside, TextPool } from './sale-draw.ts';
import { camcorderConfig } from './sandbox-data.ts';
import { Companions, preloadCompanions } from './companion.ts';
import { FIGHT_SCENE } from './fight.ts';
import { STANDOFF_SCENE } from './standoff.ts';

export const DRIVE_SCENE = 'drive';
const view = gameData.driveView;
const L = view.labels;
type Mode = DriveView['mode'];
type Rect = [number, number, number, number];
const cardKey = (id: string): string => `event-${id}`;
/** A road event with its art keys from events.json (the card picture and the sounds). */
type RoadEvent = KitRoadEvent & { card?: string; sfx?: string; sfxOmen?: string };

export interface DriveInit {
  run: LiveRun;
  /** The spot picked at dusk (the drive out). */
  spot?: string;
  /** The drive home at dawn (spec night-loop): free, no events; then the dawn card. */
  home?: boolean;
}
const STATION = 'drive-station';

export class DriveScene extends Phaser.Scene {
  private run: LiveRun | null = null;
  private spot = '';
  private mode: Mode = 'driving';
  private progress = 0;
  private event: RoadEvent | null = null;
  private result: CardResult | null = null;
  private pick = 0;
  private van: Phaser.GameObjects.Sprite | null = null;
  private mothman: Phaser.GameObjects.Sprite | null = null;
  private party: Companions | null = null;
  private art: Phaser.GameObjects.Image | null = null;
  private g: Phaser.GameObjects.Graphics | null = null;
  private texts: TextPool | null = null;
  private col: Record<string, number> = {};
  private optionRects: Rect[] = [];
  private readonly presses: string[] = [];
  private cleanup: (() => void)[] = [];
  private loaded: { textures: string[]; anims: string[]; sfx: string[] } = { textures: [], anims: [], sfx: [] };
  private home = false;
  /** Gallons pumped at the station, paid when you drive on. */
  private pending = 0;
  private status = '';
  private bg: Phaser.GameObjects.Image | null = null;

  constructor() {
    super(DRIVE_SCENE);
  }

  init(data: DriveInit): void {
    this.run = data.run;
    this.spot = data.spot ?? '';
    this.home = data.home === true;
    this.mode = this.home ? 'home' : data.run.ctx.data.game.van.gasStation ? 'station' : 'driving';
    this.pending = 0;
    this.status = '';
    this.progress = 0;
    this.event = null;
    this.result = null;
    this.pick = 0;
  }

  private roadEvents(): RoadEvent[] {
    const run = this.run;
    const ids = run?.state().drive?.eventIds ?? [];
    return run ? ids.map((id) => run.ctx.data.events.roadEvents.find((e) => e.id === id)).filter((e): e is RoadEvent => e !== undefined) : [];
  }

  preload(): void {
    const { sprites, audio } = getManifests();
    this.loaded = { textures: [], anims: [], sfx: [] };
    for (const e of this.roadEvents()) {
      if (e.card && !this.textures.exists(cardKey(e.id))) {
        this.load.image(cardKey(e.id), assetUrls.url(`events/${e.card}`));
        this.loaded.textures.push(cardKey(e.id));
      }
      for (const key of [e.sfx, e.sfxOmen]) if (typeof key === 'string' && queueSfx(this, audio, key)) this.loaded.sfx.push(key);
    }
    if (this.mode === 'station' && !this.textures.exists(STATION)) {
      this.load.image(STATION, assetUrls.url('backgrounds/' + view.station.background));
      this.loaded.textures.push(STATION);
    }
    // Della, freed (a capture): she waits by the van at the gas station.
    if (this.mode === 'station') preloadCompanions(this, this.run?.state() ?? null, 'van');
    const omen = this.omenSprite();
    if (omen && !this.textures.exists(omen.sheet)) {
      const s = sheetOf(sprites, omen.sheet);
      this.load.spritesheet(s.key, assetUrls.url(`sprites/sheets/${s.image}`), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
      this.loaded.textures.push(s.key);
    }
  }

  private omenSprite(): { sheet: string; anim: string; x: number; y: number } | null {
    const omen = this.home ? null : (this.run?.state().flags.omen ?? null);
    return omen ? ((view.omen as Record<string, { sheet: string; anim: string; x: number; y: number }>)[omen] ?? null) : null;
  }

  create(): void {
    const run = this.run as LiveRun;
    const { sprites } = getManifests();
    const theme = loadTheme(gameData.theme);
    this.col = Object.fromEntries(Object.entries(view.colours).map(([k, v]) => [k, themeColour(theme, v)]));
    this.cameras.main.roundPixels = true;
    const layer = this.add.layer();
    this.bg = this.add.image(0, 0, this.mode === 'station' ? STATION : view.background.replace(/\.png$/, '')).setOrigin(0, 0);
    layer.add(this.bg);
    const omen = this.omenSprite();
    if (omen) {
      this.loaded.anims.push(...registerAnims(this, sprites, omen.sheet));
      const s = sheetOf(sprites, omen.sheet);
      this.mothman = this.add.sprite(omen.x, omen.y, s.key).setOrigin(s.origin.x, s.origin.y).play(omen.anim);
      layer.add(this.mothman);
      const sfx = this.roadEvents().find((e) => e.omen === run.state().flags.omen)?.sfxOmen;
      if (sfx) playSfx(this, sfx);
    }
    const vs = sheetOf(sprites, view.van.sheet);
    this.van = this.add.sprite(view.van.from, view.van.y, vs.key).setOrigin(vs.origin.x, vs.origin.y).setFlipX(this.home).play(view.van.anim);
    layer.add(this.van);
    if (this.mode === 'station') this.party = new Companions(this, layer, run.state(), 'van', STATION);
    this.art = this.add.image(view.card.art[0] ?? 0, view.card.art[1] ?? 0, '__DEFAULT').setOrigin(0, 0).setVisible(false);
    layer.add(this.art);
    this.g = this.add.graphics();
    layer.add(this.g);
    this.texts = new TextPool(this, layer, camcorderConfig.osd.fonts, this.col['outline'] ?? 0);
    const keys = view.keys as Record<string, string>;
    const listener = (e: KeyboardEvent): void => {
      if (e.repeat || keys[e.code] === undefined) return;
      e.preventDefault();
      this.presses.push(e.code);
    };
    window.addEventListener('keydown', listener);
    this.cleanup.push(() => window.removeEventListener('keydown', listener));
    const click = (p: Phaser.Input.Pointer): void => void this.presses.push(`click:${Math.round(p.x)},${Math.round(p.y)}`);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, click);
    this.cleanup.push(() => this.input.off(Phaser.Input.Events.POINTER_DOWN, click));
    const wake = (): void => this.woke();
    this.events.on(Phaser.Scenes.Events.WAKE, wake);
    // Back from the pause frame: the keys pressed there were the pause menu's.
    const resume = (): void => void (this.presses.length = 0);
    this.events.on(Phaser.Scenes.Events.RESUME, resume);
    this.cleanup.push(() => this.events.off(Phaser.Scenes.Events.WAKE, wake), () => this.events.off(Phaser.Scenes.Events.RESUME, resume));
    setDriveReader(() => this.view());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const c of this.cleanup) c();
      this.cleanup = [];
      this.presses.length = 0;
      setDriveReader(null);
      this.texts?.destroy();
      this.texts = null;
      for (const k of this.loaded.anims) this.anims.remove(k);
      this.mothman?.destroy();
      this.party?.destroy();
      this.party = null;
      this.art?.destroy();
      this.mothman = null;
      this.art = null;
      for (const k of this.loaded.textures) if (this.textures.exists(k)) this.textures.remove(k);
      unloadSfx(this, this.loaded.sfx);
    });
  }

  update(_t: number, delta: number): void {
    const run = this.run;
    if (!run || this.mode === 'away') return;
    run.playSeconds += delta / 1000;
    for (const p of this.presses) this.press(p);
    this.presses.length = 0;
    if (this.mode === 'home') {
      this.progress = Math.min(1, this.progress + delta / 1000 / view.homeSeconds);
      if (this.progress >= 1) {
        this.mode = 'away';
        this.scene.start(SALE_SCENE, { run, from: DRIVE_SCENE });
      }
    }
    if (this.mode === 'driving') {
      const open = this.roadEvents().find((e) => !(e.id in (run.state().drive?.resolved ?? {})));
      const before = this.progress;
      this.progress = Math.min(1, this.progress + delta / 1000 / view.seconds);
      if (open && before < view.stopAt && this.progress >= view.stopAt) {
        this.progress = view.stopAt;
        this.showCard(open);
      } else if (this.progress >= 1) this.arrive();
    }
    if (this.van) {
      const p = this.home ? 1 - this.progress : this.progress;
      this.van.x = Math.round(view.van.from + (view.van.to - view.van.from) * p);
      if (this.mode === 'station') this.van.setPosition(view.station.van[0] ?? 0, view.station.van[1] ?? 0);
      else this.van.y = view.van.y;
      const anim = this.mode === 'driving' || this.mode === 'home' ? view.van.anim : view.van.stopped;
      if (this.van.anims.currentAnim?.key !== anim) this.van.play(anim);
    }
    this.draw();
  }

  private showCard(e: RoadEvent): void {
    this.mode = 'card';
    this.event = e;
    this.result = null;
    this.pick = Math.max(0, cardOptions(e, (this.run as LiveRun).state(), (this.run as LiveRun).ctx.data).findIndex((o) => o.met));
    if (typeof e.sfx === 'string') playSfx(this, e.sfx);
  }

  private press(code: string): void {
    const run = this.run as LiveRun;
    let action = (view.keys as Record<string, string>)[code];
    if (code.startsWith('click:')) {
      const [x, y] = code.slice(6).split(',').map(Number) as [number, number];
      const i = this.optionRects.findIndex((r) => inside(r, x, y));
      action = this.mode === 'card' ? (i >= 0 ? String(i) : undefined) : 'go';
    }
    if (action === undefined) return;
    if (action === 'pause') return openPause(this, false);
    if (this.mode === 'station') return this.pump(action);
    if (this.mode === 'empty' && action === 'go') {
      run.send({ type: 'walkToVan' });
      run.send({ type: 'endNight' });
      return this.away(SALE_SCENE);
    }
    if (this.mode === 'card' && this.event && action !== 'go') this.choose(this.event, Number(action));
    else if (this.mode === 'card' && this.event && action === 'go') this.choose(this.event, this.pick);
    else if (this.mode === 'result' && action === 'go') {
      if (run.state().pendingStandoff) return this.standoff();
      this.mode = 'driving';
      this.event = null;
      this.result = null;
    }
  }

  /** At the pump: G adds a gallon (up to the tank); Enter pays (the refuel Command) and drives on. */
  private pump(action: string): void {
    const run = this.run as LiveRun;
    const room = run.ctx.data.game.van.tankGallons - run.state().meters.gas;
    if (action === 'gas') this.pending = Math.min(Math.floor(room), this.pending + 1);
    if (action !== 'go') return;
    if (this.pending > 0 && !run.send({ type: 'refuel', gallons: this.pending })) {
      this.status = run.lastRefusal() ?? '';
      return;
    }
    this.pending = 0;
    this.status = '';
    this.mode = 'driving';
    this.party?.setVisible(false);
    this.bg?.setTexture(view.background.replace(/\.png$/, ''));
  }

  private choose(e: RoadEvent, index: number): void {
    const run = this.run as LiveRun;
    if (!run.send({ type: 'chooseOption', eventId: e.id, index })) return;
    const roll = [...run.log()].reverse().find((l) => l.kind === 'roll' && l.numbers['event'] === e.id);
    this.result = { index, r: Number(roll?.numbers['r'] ?? 0), odds: Number(roll?.numbers['oddsShown'] ?? 0), success: roll?.numbers['success'] === true };
    this.mode = 'result';
    // Stranded: the night ends where the van is (the kit goes to dawn).
    if (run.state().phase === 'dawn') this.away(SALE_SCENE);
  }

  private standoff(): void {
    this.away(STANDOFF_SCENE);
  }

  /** Another scene runs over this one with the run (a road standoff, the dawn card). */
  private away(key: string): void {
    this.mode = 'away';
    this.scene.launch(key, { run: this.run, from: DRIVE_SCENE });
    this.scene.sleep();
  }

  private woke(): void {
    // Back from a road standoff that the Hitchhiker won: Bathin takes the wheel, the fight is in the van.
    if (this.run?.state().fight && this.run.state().fight?.outcome === null) {
      this.time.delayedCall(0, () => this.away(FIGHT_SCENE));
      return;
    }
    this.input.keyboard?.resetKeys();
    this.presses.length = 0;
    this.mode = 'driving';
    this.event = null;
    this.result = null;
  }

  private arrive(): void {
    const run = this.run as LiveRun;
    this.mode = 'away';
    if (!run.send({ type: 'arrive' }) || run.state().phase !== 'park') {
      if (run.state().phase === 'dawn') this.away(SALE_SCENE);
      return;
    }
    run.send({ type: 'park', spotId: this.spot });
    // An area this build can't play: a quiet night (the call goes nowhere), back to the van.
    if (!playableArea(run.ctx.data, run.state().call ?? '')) {
      this.mode = 'empty';
      return;
    }
    this.scene.start('area', { run });
  }

  // ---- drawing ----

  private c(k: string): number {
    return this.col[k] ?? 0;
  }

  /** The dash numbers, moving toward the kit's cost of the drive (D1). */
  private dash(): { clock: string; gas: number; miles: number; total: number } {
    const run = this.run as LiveRun;
    const s = run.state();
    const area = callArea(s, run.ctx.data);
    const minutes = Math.max(0, (area?.drive?.minutes ?? 0) - (s.drive?.driveMinutesCut ?? 0));
    const total = area?.drive?.miles ?? 0;
    const p = this.progress;
    const gas = Math.max(0, s.meters.gas - p * total * run.ctx.data.game.meters.gas.drivePerMile);
    return { clock: formatClock(run.ctx.data.game, (s.clockSec ?? 0) + p * minutes * 60), gas: Math.round(gas * 10) / 10, miles: Math.round(p * total * 10) / 10, total };
  }

  private draw(): void {
    const run = this.run;
    const g = this.g;
    const t = this.texts;
    if (!run || !g || !t) return;
    g.clear();
    t.begin();
    const [dx, dy, dw, dh] = view.dash.rect as Rect;
    g.fillStyle(this.c('dash'), 1).fillRect(dx, dy, dw, dh);
    g.fillStyle(this.c('dashRule'), 1).fillRect(dx, dy, dw, 2);
    const d = this.dash();
    const area = callArea(run.state(), run.ctx.data);
    t.text('text', 2, this.c('dashText'), view.dash.at[0] ?? 0, view.dash.at[1] ?? 0, fill(this.home ? L.home : L.dash, { clock: d.clock, gas: d.gas, mi: d.miles, miles: d.total, area: area?.name ?? '' }));
    if (this.mode === 'station') drawStation(g, t, run.state(), run.ctx.data, this.pending, this.status, (k) => this.c(k));
    if (this.mode === 'empty') drawEmpty(g, t, (k) => this.c(k));
    const e = this.event;
    if (e && (this.mode === 'card' || this.mode === 'result')) {
      if (this.art && this.textures.exists(cardKey(e.id))) this.art.setTexture(cardKey(e.id)).setVisible(true);
      this.optionRects = drawCard(g, t, e, run.state(), run.ctx.data, this.result, this.pick, (k) => this.c(k));
    } else {
      this.art?.setVisible(false);
      this.optionRects = [];
    }
    t.end();
  }

  /** The hook's view. */
  view(): DriveView | null {
    const run = this.run;
    if (!run) return null;
    const s = run.state();
    const d = this.dash();
    const e = this.event;
    return {
      phase: s.phase,
      mode: this.mode,
      progress: this.progress,
      spot: this.spot,
      clock: d.clock,
      gas: d.gas,
      miles: d.miles,
      omen: s.flags.omen,
      mothman: this.mothman?.visible === true,
      event: e ? { id: e.id, title: e.title, options: cardOptions(e, s, run.ctx.data) } : null,
      result: e && this.result ? { ...this.result, text: resultText(e, this.result) } : null,
      pending: this.pending,
      status: this.status,
    };
  }
}
