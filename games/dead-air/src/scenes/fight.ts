// The Fight scene (spec combat B.1; docs/UI_HAUNTING.md "Fight"): launched over the sleeping Area with its LiveRun,
// like the standoff. Left: the horror in the viewfinder (the fight background and its layered portrait through the
// camcorder's live filter; REC and the brackets on the unfiltered UI layer; the focus brackets on the part you aim at).
// Right: what it shows it will do, the range, its parts, your body, Nerve, battery, the reel. Below: the move and the
// action cards with their keys and odds. Enter plays the turn (kit `fightTurn`); when it is over Enter leaves the
// fight (kit `leaveFight`) and wakes the Area. At low Nerve the panel lies a little: the intent box glitches.
import Phaser from 'phaser';
import {
  bandName,
  companionPips,
  companionProblem,
  filming,
  entityById,
  fightCompanion,
  fightEnv,
  hitChance,
  sheetOf,
  MAINS,
  meterValue,
  swingWeapon,
  turnProblem,
  type CompanionAct,
  type Main,
  type Move,
  type OpenFight,
  type TurnEnv,
} from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { getManifests } from '../assets/manifests.ts';
import { setFightReader } from '../dev/test-hook.ts';
import { mountViewFilter, type ViewFilter } from '../stage/camcorder.ts';
import { playSfx, queueSfx, unloadSfx } from '../stage/sfx.ts';
import { loadTheme } from '../stage/theme.ts';
import { themeColour } from 'horror-kit';
import { FightAnim, type TurnAnim } from './fight-anim.ts';
import { FightPortrait, loadPortraitImages, partTexture, portraitFile, preloadPortrait, unloadPortrait } from './fight-portrait.ts';
import type { LiveRun } from './live-run.ts';
import { camcorderConfig } from './sandbox-data.ts';

export interface FightInit {
  run: LiveRun;
  from: string;
}

export const FIGHT_SCENE = 'fight';
const view = gameData.fightView;
const L = view.labels;
const T = view.turns;
type Who = 'you' | 'companion' | 'it';
const PARTS = ['head', 'torso', 'arm_left', 'arm_right', 'legs'];
const MOVE_ORDER: Move[] = ['advance', 'back', 'hold', 'stance', 'flee', 'none'];
const MAIN_ORDER: Main[] = ['attack', 'throw', 'light', 'shove', 'bandage', 'painkillers', 'talk', 'rewind', 'pause', 'fastForward', 'tracking', 'finish', 'exorcise', 'capture', 'wipe', 'possess'];
/** While possessed the row is the spirit's powers first (keys 6-8), then what a body can still do. */
const POSSESSED_ORDER: Main[] = ['attack', 'throw', 'light', 'bandage', 'painkillers', 'talk', 'wipe'];
const POWER_KEYS = ['6', '7', '8'];
/** The outcomes that take the horror out of the picture, and how long its body takes to go (ms). */
const BEATEN = ['won', 'exorcised', 'captured'];
const GONE_MS = 900;
/** A rider's portrait (riders.json `portrait`: the sheet and the neutral face's frame name). */
const riderPortrait = (run: LiveRun, id: string): { sheet?: string; neutral?: string } | undefined =>
  (run.ctx.data.riders.riders.find((r) => r.id === id) as unknown as { portrait?: { sheet?: string; neutral?: string } } | undefined)?.portrait;
const keyOf = (map: Record<string, string>, v: string): string => (Object.entries(map).find(([, x]) => x === v)?.[0] ?? '').replace(/^(Key|Digit)/, '');

interface Card {
  kind: 'move' | 'main' | 'companion';
  id: string;
  rect: [number, number, number, number];
}

export class FightScene extends Phaser.Scene {
  run: LiveRun | null = null;
  from = '';
  private filter: ViewFilter | null = null;
  private world: Phaser.GameObjects.Layer | null = null;
  private ui: Phaser.GameObjects.Layer | null = null;
  private g: Phaser.GameObjects.Graphics | null = null;
  private portrait: FightPortrait | null = null;
  private portraitId = '';
  private bg: Phaser.GameObjects.Image | null = null;
  private bgKey = '';
  private texts: Phaser.GameObjects.BitmapText[] = [];
  private textAt = 0;
  private col: Record<string, number> = {};
  private cards: Card[] = [];
  private readonly presses: string[] = [];
  private cleanup: (() => void)[] = [];
  private dirty = true;
  /** The turn being chosen. */
  move: Move = 'none';
  main: Main = 'attack';
  target = 'torso';
  throwItem: string | null = null;
  tapeItem: string | null = null;
  private glitch = 0;
  private burnUntil = 0;
  /** When the horror was beaten this fight (ms; 0 = not seen go): its body fades out over GONE_MS. */
  private goneAt = 0;
  private fxUntil = 0;
  private fxKind: 'rewind' | 'pause' = 'rewind';
  private lastFight: OpenFight | null = null;
  private readonly anim = new FightAnim(view.anim);
  private loadedSfx: string[] = [];
  /**
   * The turn strip (riders skill.fight, fightView.turns): whose pick it is (you, then the companion), her act, and the
   * round playing back as beats (who acts now, seconds into it); the three portraits.
   */
  private phase: 'you' | 'companion' = 'you';
  private act: CompanionAct = 'wait';
  private beat: { list: Who[]; i: number; t: number; act: CompanionAct } | null = null;
  private faces: Partial<Record<Who, Phaser.GameObjects.Image>> = {};
  private companionId: string | null = null;
  private markerColour = 0;
  /** A played tape's eyes in the corner of the picture. */
  private eyes: Phaser.GameObjects.Image | null = null;

  constructor() {
    super(FIGHT_SCENE);
  }

  init(data: FightInit): void {
    this.run = data.run;
    this.from = data.from;
    this.move = 'none';
    this.main = 'attack';
    this.target = 'torso';
    this.throwItem = null;
    this.phase = 'you';
    this.act = 'wait';
    this.beat = null;
    this.goneAt = 0;
    this.faces = {};
    this.dirty = true;
    this.lastFight = null;
  }

  preload(): void {
    const f = this.run?.state().fight;
    const e = f && this.run ? entityById(this.run.ctx.data, f.entityId)?.combat : undefined;
    if (!f || !e) return;
    this.portraitId = e.portrait;
    preloadPortrait(this, e.portrait);
    this.loadedSfx = [];
    for (const key of Object.values(view.anim.sfx)) if (queueSfx(this, getManifests().audio, key)) this.loadedSfx.push(key);
    // The turn strip: your camcorder's eye, the companion's portrait (her rider portrait sheet).
    if (!this.textures.exists('turn-you')) this.load.image('turn-you', assetUrls.url(T.you));
    const co = this.run && !e.host ? fightCompanion(this.run.state(), this.run.ctx.data) : null;
    const sheet = co && this.run ? riderPortrait(this.run, co.id)?.sheet : undefined;
    if (sheet && !this.textures.exists(sheet)) {
      const s = sheetOf(getManifests().sprites, sheet);
      this.load.spritesheet(s.key, assetUrls.url(`sprites/sheets/${s.image}`), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    }
    if (f.rule && !this.textures.exists('shelf-eyes')) this.load.image('shelf-eyes', assetUrls.url('ui/shelf/eyes.png'));
    const bg = e.backgrounds[f.where] ?? Object.values(e.backgrounds)[0];
    if (bg) {
      this.bgKey = `fight-${bg.replace(/\.png$/, '')}`;
      if (!this.textures.exists(this.bgKey)) this.load.image(this.bgKey, assetUrls.url(`combat/${bg}`));
    }
  }

  create(): void {
    const run = this.run;
    const f = run?.state().fight;
    if (!run || !f) {
      console.error('NIGHT STRINGER: the Fight scene opened without an open fight');
      this.scene.stop();
      if (this.from) this.scene.wake(this.from);
      return;
    }
    const theme = loadTheme(gameData.theme);
    this.col = Object.fromEntries(Object.entries(view.colours).map(([k, v]) => [k, themeColour(theme, v)]));
    const [px, py, pw, ph] = view.picture;
    const cam = this.cameras.main;
    cam.setViewport(px ?? 0, py ?? 0, pw ?? 800, ph ?? 500);
    cam.roundPixels = true;
    cam.setBackgroundColor(this.col['background'] ?? 0);
    this.filter = mountViewFilter(this, cam, theme, camcorderConfig);
    this.filter.filter.view = 'live';
    this.world = this.add.layer();
    if (this.bgKey && this.textures.exists(this.bgKey)) {
      this.bg = this.add.image(0, 0, this.bgKey).setOrigin(0, 0);
      this.world.add(this.bg);
    }
    this.ui = this.add.layer();
    this.g = this.add.graphics();
    this.ui.add(this.g);
    const uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    uiCam.roundPixels = true;
    cam.ignore(this.ui);
    uiCam.ignore(this.world);
    loadPortraitImages(this, this.portraitId, () => {
      const p = portraitFile(this, this.portraitId);
      if (p && this.world) {
        this.portrait = new FightPortrait(this, this.world, this.portraitId, p);
        this.portrait.flashColour = this.col['flash'] ?? 0;
      }
      this.mountItsFace();
      this.dirty = true;
    });

    this.markerColour = themeColour(theme, T.marker);
    this.mountFaces();
    this.eyes = null;
    const rule = f.rule ? run.ctx.data.entity.entities.find((x) => x.combat?.tapeRule?.name === f.rule)?.combat?.tapeRule : undefined;
    if (rule && this.textures.exists('shelf-eyes')) {
      this.eyes = this.add.image(736, 44, 'shelf-eyes').setTint(themeColour(theme, rule.eyes));
      this.ui.add(this.eyes);
    }
    this.cleanup.push(run.onChange(() => (this.dirty = true)));
    const listener = (e: KeyboardEvent): void => {
      if (e.repeat) return;
      this.presses.push(e.code);
      e.preventDefault();
    };
    window.addEventListener('keydown', listener);
    this.cleanup.push(() => window.removeEventListener('keydown', listener));
    // F9 (scale mode) stays with the sleeping Area's listener; a second one here toggled twice (spec slice-check).
    const click = (p: Phaser.Input.Pointer): void => {
      this.presses.push(`click:${Math.round(p.x)},${Math.round(p.y)}`);
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, click);
    this.cleanup.push(() => this.input.off(Phaser.Input.Events.POINTER_DOWN, click));
    setFightReader(() => this.view());

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const c of this.cleanup) c();
      this.cleanup = [];
      this.presses.length = 0;
      setFightReader(null);
      this.portrait?.destroy();
      this.portrait = null;
      unloadPortrait(this, this.portraitId);
      if (this.bgKey && this.textures.exists(this.bgKey)) this.textures.remove(this.bgKey);
      unloadSfx(this, this.loadedSfx);
      this.loadedSfx = [];
      this.filter?.destroy();
      for (const t of this.texts) t.destroy();
      this.texts = [];
      this.world?.destroy();
      this.ui?.destroy();
    });
  }

  update(_t: number, delta: number): void {
    const run = this.run;
    if (!run) return;
    for (const p of this.presses) this.press(p);
    this.presses.length = 0;
    const f = run.state().fight;
    if (f?.possessed) {
      this.glitch += delta;
      if (this.glitch > 120) {
        this.glitch = 0;
        this.dirty = true;
      }
    }
    // Low Nerve: the intent box glitches now and then (docs/UI_HAUNTING.md: the OSD lies at low Nerve).
    if (f && run.state().meters.nerve <= (gameData.combat.hit.lowNerveAt ?? 3)) {
      this.glitch += delta;
      if (this.glitch > 350) {
        this.glitch = 0;
        this.dirty = true;
      }
    }
    this.stepBeats(delta / 1000);
    // The attack animations: redraw every frame while one plays; the jolt toward you shakes and sounds once.
    if (this.anim.active()) {
      this.anim.step(delta);
      if (this.anim.lungeNow()) {
        this.cameras.main.shake(view.anim.lungeMs, 0.012);
        playSfx(this, view.anim.sfx.hurt);
      }
      this.cameras.main.setZoom(this.anim.active() ? this.anim.zoom() : 1);
      this.dirty = true;
    }
    if (this.dirty) {
      this.dirty = false;
      this.draw();
    }
  }

  // ---- input ----

  private env(): TurnEnv | null {
    const run = this.run;
    const f = run?.state().fight;
    return run && f ? fightEnv(run.state(), f, run.ctx) : null;
  }

  private throwables(env: TurnEnv): string[] {
    return this.run?.ctx.data.items.items.filter((i) => i.weapon?.thrown && env.has(i.id) > 0).map((i) => i.id) ?? [];
  }

  private press(code: string): void {
    const run = this.run;
    const f = run?.state().fight;
    if (!run || !f) return;
    this.dirty = true;
    if (f.outcome !== null) {
      if (this.beat) return;
      if (code === 'Enter' || code.startsWith('click:')) this.leave();
      return;
    }
    // A round playing back: wait for it.
    if (this.beat) return;
    if (this.phase === 'companion') return this.pressCompanion(code);
    if (code.startsWith('click:')) {
      const [x, y] = code.slice(6).split(',').map(Number) as [number, number];
      const card = this.cards.find((c) => x >= c.rect[0] && y >= c.rect[1] && x < c.rect[0] + c.rect[2] && y < c.rect[1] + c.rect[3]);
      if (card) {
        if (card.kind === 'move') this.move = this.move === card.id ? 'none' : (card.id as Move);
        else this.pickMain(card.id as Main);
        return;
      }
      // A click on the picture aims at the part under it.
      for (const id of PARTS) {
        const r = this.portrait?.partRect(id);
        if (r && x >= r[0] && y >= r[1] && x < r[0] + r[2] && y < r[1] + r[3] && (f.parts[id]?.hp ?? 0) > 0) this.target = id;
      }
      return;
    }
    if (code === 'Enter' || code === 'Space') return this.endYourPick();
    const keys = view.keys;
    const mv = (keys.moves as Record<string, string>)[code];
    if (mv) {
      this.move = this.move === mv ? 'none' : (mv as Move);
      return;
    }
    const power = (keys.powers as Record<string, number>)[code];
    if (power !== undefined && f.possessed) {
      const m = f.possessed.powers[power];
      if (m) this.main = m as Main;
      return;
    }
    const mn = (keys.mains as Record<string, string>)[code];
    if (mn) return this.pickMain(mn as Main);
    if (code === 'ArrowLeft' || code === 'ArrowUp' || code === 'ArrowRight' || code === 'ArrowDown') {
      const live = PARTS.filter((p) => (f.parts[p]?.hp ?? 0) > 0);
      const i = live.indexOf(this.target);
      const d = code === 'ArrowLeft' || code === 'ArrowUp' ? -1 : 1;
      this.target = live[(i + d + live.length) % live.length] ?? 'torso';
    }
  }

  /** Enter on your pick: with a companion, her pick comes next (if yours can be played); else the round plays. */
  private endYourPick(): void {
    const f = this.run?.state().fight;
    const env = this.env();
    if (!f || !env) return;
    if (!this.companionId || f.comingBack) return this.play();
    const mine = { move: this.move, main: this.main, target: null, item: this.main === 'throw' ? this.throwItem : this.main === 'possess' ? this.tapeItem : null };
    if (turnProblem(f, mine, env) !== null) return this.play();
    this.phase = 'companion';
    this.act = 'wait';
  }

  /** Her pick: her keys (or a click on her card), Enter plays the round, Esc goes back to yours. */
  private pressCompanion(code: string): void {
    if (code === 'Escape' || code === 'Backspace') {
      this.phase = 'you';
      return;
    }
    if (code === 'Enter' || code === 'Space') return this.play();
    if (code.startsWith('click:')) {
      const [x, y] = code.slice(6).split(',').map(Number) as [number, number];
      const card = this.cards.find((c) => c.kind === 'companion' && x >= c.rect[0] && y >= c.rect[1] && x < c.rect[0] + c.rect[2] && y < c.rect[1] + c.rect[3]);
      if (card) this.act = card.id as CompanionAct;
      return;
    }
    const a = (T.keys as Record<string, string>)[code];
    if (a) this.act = a as CompanionAct;
  }

  /** The band after your chosen move (where she acts). */
  private bandAfterYou(f: OpenFight): number {
    return Math.max(0, Math.min(3, f.band + (this.move === 'advance' ? 1 : this.move === 'back' && f.band < 3 ? -1 : 0)));
  }

  /** The three portraits of the turn strip (images on the UI layer; drawn in place by drawTurns). */
  private mountFaces(): void {
    const run = this.run;
    const f = run?.state().fight;
    if (!run || !f || !this.ui) return;
    const host = entityById(run.ctx.data, f.entityId)?.combat?.host;
    const co = host ? null : fightCompanion(run.state(), run.ctx.data);
    this.companionId = co?.id ?? null;
    if (this.textures.exists('turn-you')) this.faces.you = this.add.image(0, 0, 'turn-you').setOrigin(0, 0);
    const portrait = co ? riderPortrait(run, co.id) : undefined;
    if (portrait?.sheet && this.textures.exists(portrait.sheet)) {
      const s = sheetOf(getManifests().sprites, portrait.sheet);
      const frame = (s as unknown as { index?: Record<string, number> }).index?.[portrait.neutral ?? ''] ?? 0;
      this.faces.companion = this.add.image(0, 0, portrait.sheet, frame).setOrigin(0, 0);
    }
    for (const im of Object.values(this.faces)) if (im) this.ui.add(im);
  }

  /** Its face: the head part of its fight portrait, once its images are in. */
  private mountItsFace(): void {
    if (this.faces.it || !this.ui) return;
    const t = partTexture(this, this.portraitId, 'head');
    if (!t) return;
    const [x, y, w, h] = t.rect;
    const im = this.add.image(0, 0, t.key).setOrigin(0, 0).setCrop(x, y, w, h);
    im.setData('rect', t.rect);
    this.ui.add(im);
    this.faces.it = im;
  }

  /** The round playing back: each beat lasts its seconds; then it is your pick again. */
  private stepBeats(dt: number): void {
    const b = this.beat;
    if (!b) return;
    b.t += dt;
    const who = b.list[b.i] ?? 'it';
    if (b.t >= (T.beats as Record<Who, number>)[who]) {
      b.t = 0;
      b.i++;
      if (b.i >= b.list.length) this.beat = null;
    }
    this.dirty = true;
  }

  /** Who is lit on the strip now. */
  private acting(f: OpenFight): Who | null {
    if (this.beat) return this.beat.list[this.beat.i] ?? null;
    if (f.outcome !== null) return null;
    return this.phase === 'companion' ? 'companion' : 'you';
  }

  /** The turn strip: YOU, her, IT; the one acting framed and lit, the others dim; her nerve pips; whose turn it is. */
  private drawTurns(f: OpenFight, env: TurnEnv | null): void {
    const g = this.g as Phaser.GameObjects.Graphics;
    const c = this.col;
    const [bx, by, bw] = T.box as [number, number, number, number];
    const [fw, fh] = T.frame as [number, number];
    const who: Who[] = this.companionId ? ['you', 'companion', 'it'] : ['you', 'it'];
    const lit = this.acting(f);
    const total = who.length * fw + (who.length - 1) * T.gap;
    let x = bx + (bw - total) / 2;
    const y = by + 30;
    const name = (env?.companion?.name ?? '').toUpperCase();
    const title = lit === 'you' ? T.labels.yourTurn : lit === 'companion' ? T.labels.herTurn.replace('{name}', name) : lit === 'it' ? T.labels.itsTurn : '';
    this.text('text', 2, lit === 'it' ? (c['dangerText'] ?? 0) : (c['line'] ?? 0), bx + bw / 2, by + 2, title, 'center');
    who.forEach((w, i) => {
      const on = w === lit;
      g.fillStyle(c['background'] ?? 0, 1).fillRect(x - 3, y - 3, fw + 6, fh + 6);
      if (on) g.fillStyle(w === 'it' ? (c['danger'] ?? 0) : (c['line'] ?? 0), 1).fillRect(x - 3, y - 3, fw + 6, 3).fillRect(x - 3, y + fh, fw + 6, 3).fillRect(x - 3, y - 3, 3, fh + 6).fillRect(x + fw, y - 3, 3, fh + 6);
      const im = this.faces[w];
      if (im) {
        if (w === 'it') {
          const [rx, ry, rw, rh] = (im.getData('rect') as [number, number, number, number]) ?? [0, 0, fw, fh];
          const k = Math.min(fw / rw, fh / rh);
          im.setScale(k).setPosition(Math.round(x + (fw - rw * k) / 2 - rx * k), Math.round(y + (fh - rh * k) / 2 - ry * k));
        } else {
          const k = Math.min(fw / im.width, fh / im.height);
          im.setScale(k).setPosition(Math.round(x + (fw - im.width * k) / 2), Math.round(y + (fh - im.height * k) / 2));
        }
        im.setAlpha(on || lit === null ? 1 : 0.35).setVisible(true);
      }
      const label = w === 'you' ? T.labels.you : w === 'it' ? T.labels.it : name;
      this.text('label', 2, on ? (w === 'it' ? (c['dangerText'] ?? 0) : (c['line'] ?? 0)) : (c['dim'] ?? 0), x + fw / 2, y + fh + 8, label, 'center');
      if (w === 'companion' && env?.companion) {
        const left = companionPips(f, env);
        for (let k = 0; k < env.companion.pips; k++) g.fillStyle(k < left ? (c['good'] ?? 0) : (c['empty'] ?? 0), 1).fillCircle(x + fw / 2 - (env.companion.pips - 1) * 8 + k * 16, y + fh + 32, 5);
      }
      if (i < who.length - 1) g.fillStyle(c['dim'] ?? 0, 1).fillTriangle(x + fw + 5, y + fh / 2 - 6, x + fw + 5, y + fh / 2 + 6, x + fw + 12, y + fh / 2);
      x += fw + T.gap;
    });
  }

  /** Her marker on the range track: at your end; on its cell while she holds it (the hold's beats). */
  private drawMarker(f: OpenFight, env: TurnEnv | null, x0: number, y: number): void {
    if (!this.companionId || !env?.companion) return;
    const g = this.g as Phaser.GameObjects.Graphics;
    const holding = this.beat !== null && this.beat.act === 'hold' && this.beat.i >= 1;
    const x = holding ? x0 + 80 + f.band * 92 + 43 : x0 + 66;
    g.fillStyle(this.col['background'] ?? 0, 1).fillRect(x - 10, y - 1, 20, 16);
    g.fillStyle(this.markerColour, 1).fillRect(x - 9, y, 18, 14);
    this.text('label', 2, this.col['line'] ?? 0, x, y + 2, (env.companion.name[0] ?? '').toUpperCase(), 'center');
  }

  /** Her cards (her pick): what each does here, its cost, greyed where it can't (the band after your move, her pips). */
  private drawCompanionCards(f: OpenFight, env: TurnEnv): void {
    const C = view.cards;
    const c = this.col;
    const mv = (L.moves as Record<string, string>)[this.move] ?? this.move;
    const mn = (L.mains as Record<string, string>)[this.main] ?? this.main;
    this.text('label', 2, c['dim'] ?? 0, C.move[0] ?? 0, (C.move[1] ?? 0) - 2, L.move);
    this.text('text', 2, c['line'] ?? 0, (C.move[0] ?? 0) + 64, (C.move[1] ?? 0) + 18, T.labels.summary.replace('{move}', mv).replace('{main}', mn));
    this.text('label', 2, c['dim'] ?? 0, (C.move[0] ?? 0) + 64, (C.move[1] ?? 0) + 40, T.labels.back);
    this.text('label', 2, c['good'] ?? 0, C.main[0] ?? 0, (C.main[1] ?? 0) - 2, (env.companion?.name ?? '').toUpperCase());
    const band = this.bandAfterYou(f);
    (T.order as CompanionAct[]).forEach((a, i) => {
      const x = (C.main[0] ?? 0) + 64 + i * (C.w + C.gap);
      const y = C.main[1] ?? 0;
      const bad = companionProblem(f, a, band, env);
      const cost = a === 'wait' ? 0 : (env.companion?.acts[a]?.cost ?? 0);
      const sub = cost === 0 ? T.labels.free : T.labels.costs.replace('{n}', String(cost));
      this.card(x, y, keyOf(T.keys as Record<string, string>, a), (T.labels.cards as Record<string, string>)[a] ?? a, sub, this.act === a, bad !== null);
      this.cards.push({ kind: 'companion', id: a, rect: [x, y, C.w, C.h] });
    });
    // why the picked one can't (the band, the pips)
    const why = companionProblem(f, this.act, band, env);
    if (why) this.text('label', 2, c['dangerText'] ?? 0, (C.main[0] ?? 0) + 64, (C.main[1] ?? 0) + C.h + 12, why.toUpperCase());
  }

  private pickMain(m: Main): void {
    const env = this.env();
    if (m === 'throw' && env) {
      const list = this.throwables(env);
      if (this.main === 'throw' && list.length > 1) {
        const i = list.indexOf(this.throwItem ?? '');
        this.throwItem = list[(i + 1) % list.length] ?? null;
      } else this.throwItem = list[0] ?? null;
    }
    if (m === 'possess' && env) {
      const list = this.tapes(env);
      if (this.main === 'possess' && list.length > 1) {
        const i = list.indexOf(this.tapeItem ?? '');
        this.tapeItem = list[(i + 1) % list.length] ?? null;
      } else this.tapeItem = list[0] ?? null;
    }
    this.main = m;
  }

  private tapes(env: TurnEnv): string[] {
    return this.run?.ctx.data.items.items.filter((i) => env.spirit?.(i.id) && env.has(i.id) > 0).map((i) => i.id) ?? [];
  }

  private play(): void {
    const run = this.run;
    const f = run?.state().fight;
    if (!run || !f) return;
    const live = (f.parts[this.target]?.hp ?? 0) > 0;
    const back = f.comingBack;
    const cmd = {
      type: 'fightTurn' as const,
      move: back ? 'none' : this.move,
      main: back ? 'none' : this.main,
      ...(live && (f.stance === 'rec' || this.main === 'hatShadow') ? { target: this.target } : {}),
      ...(this.main === 'throw' && this.throwItem ? { item: this.throwItem } : {}),
      ...(this.main === 'possess' && this.tapeItem ? { item: this.tapeItem } : {}),
      ...(this.companionId ? { companion: this.act } : {}),
    };
    const before = f.parts;
    const bodyBefore = f.body;
    const aimed = this.portrait?.partRect(this.target) ?? null;
    if (run.send(cmd)) {
      this.move = 'none';
      const now = run.state().fight;
      if (now && !now.possessed && ['askIn', 'blackEyes', 'littleHands', 'unseen', 'flicker', 'hatShadow', 'possess'].includes(this.main)) this.main = 'attack';
      const after = run.state().fight;
      // A part destroyed this turn: the picture jolts.
      if (after && PARTS.some((p) => (before[p]?.hp ?? 0) > 0 && (after.parts[p]?.hp ?? 0) <= 0)) this.cameras.main.shake(160, 0.01);
      if (cmd.main === 'rewind' || cmd.main === 'pause') {
        this.fxKind = cmd.main;
        this.fxUntil = this.time.now + 700;
        for (const t of [120, 240, 360, 480, 600, 720]) this.time.delayedCall(t, () => (this.dirty = true));
      }
      if (after?.outcome === 'exorcised') {
        this.burnUntil = this.time.now + 220;
        this.time.delayedCall(240, () => (this.dirty = true));
      }
      if (after) this.anim.start(this.turnAnim(cmd.main, before, after, bodyBefore, aimed));
      // The round plays back as beats: you, her, it; the strip lights each in turn. A beaten horror takes no turn after
      // yours (nor does she): the round ends on your blow, and the body sinks out of the picture.
      const beaten = after !== null && after !== undefined && BEATEN.includes(after.outcome ?? '');
      if (beaten) {
        this.goneAt = this.time.now;
        for (let t = 50; t <= GONE_MS + 50; t += 50) this.time.delayedCall(t, () => (this.dirty = true));
      }
      this.beat = { list: beaten ? ['you'] : this.companionId ? ['you', 'companion', 'it'] : ['you', 'it'], i: 0, t: 0, act: this.act };
      this.phase = 'you';
      this.act = 'wait';
      if (after && (after.parts[this.target]?.hp ?? 0) <= 0) this.target = PARTS.find((p) => (after.parts[p]?.hp ?? 0) > 0) ?? 'torso';
    }
  }

  /** 0..1: how far the beaten horror has faded (1 at once for a fight already over when the screen opened). */
  private goneness(f: OpenFight): number {
    if (!BEATEN.includes(f.outcome ?? '')) return 0;
    if (this.goneAt === 0) return 1;
    return Math.min(1, (this.time.now - this.goneAt) / GONE_MS);
  }

  /** What to replay of the turn just played: your swing (hit or miss, on which part) and whether it hurt you. */
  private turnAnim(main: string, before: OpenFight['parts'], after: OpenFight, bodyBefore: OpenFight['body'], aimed: [number, number, number, number] | null): TurnAnim {
    const struck = PARTS.find((p) => (after.parts[p]?.hp ?? 0) < (before[p]?.hp ?? 0)) ?? null;
    const swung = main === 'attack' || main === 'throw';
    const rect = (struck ? this.portrait?.partRect(struck) : null) ?? aimed ?? this.portrait?.partRect('torso') ?? null;
    const hurt = PARTS.some((p) => (after.body[p]?.hp ?? 0) < (bodyBefore[p]?.hp ?? 0));
    return { swing: swung && rect ? { rect, hit: struck !== null, part: struck ?? this.target } : null, hurt };
  }

  private leave(): void {
    const run = this.run;
    if (!run) return;
    this.lastFight = run.state().fight;
    run.send({ type: 'leaveFight' });
    this.scene.stop();
    if (this.from) this.scene.wake(this.from);
  }

  // ---- drawing ----

  private text(font: 'label' | 'text', scale: number, colour: number, x: number, y: number, s: string, align: 'left' | 'center' | 'right' = 'left'): void {
    let t = this.texts[this.textAt];
    const key = camcorderConfig.osd.fonts[font];
    const base = (this.cache.bitmapFont.get(key) as { data: { size: number } } | undefined)?.data.size ?? 1;
    if (!t || t.font !== key) {
      t?.destroy();
      t = this.add.bitmapText(0, 0, key, '', base * scale);
      this.ui?.add(t);
      this.texts[this.textAt] = t;
    }
    this.textAt++;
    t.setFontSize(base * scale).setText(s).setTint(colour).setVisible(true);
    t.setPosition(Math.round(align === 'center' ? x - t.width / 2 : align === 'right' ? x - t.width : x), Math.round(y));
  }

  private bar(x: number, y: number, w: number, value: number, max: number, colour: number): void {
    const g = this.g as Phaser.GameObjects.Graphics;
    const cells = Math.max(1, max);
    const cw = Math.max(2, Math.floor((w - (cells - 1) * 2) / cells));
    for (let i = 0; i < cells; i++) g.fillStyle(i < value ? colour : (this.col['empty'] ?? 0), 1).fillRect(x + i * (cw + 2), y, cw, 10);
  }

  private draw(): void {
    const run = this.run;
    const g = this.g;
    if (!run || !g) return;
    const s = run.state();
    const f = s.fight ?? this.lastFight;
    if (!f) return;
    this.textAt = 0;
    g.clear();
    const env = s.fight ? this.env() : null;
    const c = this.col;
    const W = this.scale.width;
    const H = this.scale.height;
    // The panel and the card strip.
    g.fillStyle(c['panel'] ?? 0, 1).fillRect(800, 0, W - 800, 500).fillRect(0, 500, W, H - 500);
    this.portrait?.draw(f, this.anim.nudge(), this.anim.flash(), this.goneness(f));
    // Nearness without growing past the frame: the background zooms in, dark edges close in, the brackets turn red.
    const band = Math.max(0, Math.min(3, f.band));
    const [px1, py1, pw1, ph1] = view.picture as [number, number, number, number];
    if (this.bg) {
      const z = view.portrait.bgZoom[band] ?? 1;
      this.bg.setScale(z).setPosition(Math.round((pw1 * (1 - z)) / 2), Math.round((ph1 * (1 - z)) / 2));
    }
    const edge = view.portrait.edge[band] ?? 0;
    if (edge > 0) g.fillStyle(c['background'] ?? 0, 1).fillRect(px1, py1, pw1, edge).fillRect(px1, py1 + ph1 - edge, pw1, edge).fillRect(px1, py1, edge, ph1).fillRect(px1 + pw1 - edge, py1, edge, ph1);
    // Viewfinder brackets; REC while filming; the aim brackets on the target.
    const [bx, by, bw, bh] = view.brackets as [number, number, number, number];
    const arm = view.arm;
    g.fillStyle(band >= view.portrait.redFrom ? (c['danger'] ?? 0) : (c['line'] ?? 0), 1);
    for (const [x, y, sx, sy] of [
      [bx, by, 1, 1],
      [bx + bw, by, -1, 1],
      [bx, by + bh, 1, -1],
      [bx + bw, by + bh, -1, -1],
    ] as const) {
      g.fillRect(sx > 0 ? x : x - arm, y, arm, 1).fillRect(x, sy > 0 ? y : y - arm, 1, arm);
    }
    // Possessed: the lens shows only static (no REC, no aiming).
    const rec = filming(f);
    if (rec) {
      g.fillStyle(c['danger'] ?? 0, 1).fillCircle(view.rec.dot[0] ?? 0, view.rec.dot[1] ?? 0, view.rec.radius);
      this.text('text', 2, c['line'] ?? 0, view.rec.text[0] ?? 0, view.rec.text[1] ?? 0, camcorderConfig.osd.labels.rec);
    }
    if (rec && s.fight) {
      const r = this.portrait?.partRect(this.target);
      if (r) aim(g, r, c['danger'] ?? 0);
    }
    // Black goo on the lens (a STRIKE up close): blobs over the picture until WIPE.
    if (f.goo) goo(g, view.picture as [number, number, number, number], c['background'] ?? 0, c['empty'] ?? 0);
    // The attack animations over the picture (the smear, the goo off a hit, the red edges when it hurts you).
    this.anim.draw(g, view.picture as [number, number, number, number], { smear: c['line'] ?? 0, edge: c['flash'] ?? 0, ink: c['background'] ?? 0, rim: c['gooRim'] ?? 0, hurt: c['danger'] ?? 0 });
    // REWIND / PAUSE: the VHS special shows itself the VCR's way for a moment.
    if (this.time.now < this.fxUntil) {
      const [px0, py0, pw0, ph0] = view.picture as [number, number, number, number];
      for (let i = 0; i < 6; i++) {
        const y = py0 + Math.floor(Math.random() * ph0);
        g.fillStyle(c['line'] ?? 0, 1).fillRect(px0, y, pw0, this.fxKind === 'pause' ? 2 : 6);
      }
      this.text('text', 3, c['line'] ?? 0, px0 + pw0 - 120, py0 + 26, this.fxKind === 'pause' ? L.pause : L.rewind, 'right');
    }
    // Possessed: the picture tears into static bands (redrawn several times a second).
    if (f.possessed) {
      const [px0, py0, pw0, ph0] = view.picture as [number, number, number, number];
      for (let i = 0; i < 26; i++) {
        const y = py0 + Math.floor(Math.random() * ph0);
        g.fillStyle(i % 3 === 0 ? (c['line'] ?? 0) : (c['dim'] ?? 0), 1).fillRect(px0, y, pw0, 1 + Math.floor(Math.random() * 3));
      }
      for (let i = 0; i < 260; i++) g.fillStyle(c['line'] ?? 0, 1).fillRect(px0 + Math.floor(Math.random() * pw0), py0 + Math.floor(Math.random() * ph0), 2, 2);
      this.text('text', 3, c['dangerText'] ?? 0, px0 + pw0 / 2, py0 + 40, L.possessed, 'center');
    }
    // The fight log: the last lines, OSD-style over the picture.
    const lines = f.lines.slice(-view.log.lines);
    lines.forEach((l, i) => this.text('label', 2, l.who === 'it' ? (c['dangerText'] ?? 0) : (c['line'] ?? 0), view.log.at[0] ?? 0, (view.log.at[1] ?? 0) + i * view.log.step, l.text.toUpperCase()));

    // Panel.
    const P = view.panel;
    const x0 = P.x;
    const name = entityById(run.ctx.data, f.entityId)?.name ?? f.entityId;
    this.text('text', 2, c['line'] ?? 0, x0, P.name, name.toUpperCase());
    this.text('label', 2, c['dim'] ?? 0, x0, P.meta, `${L.turn} ${f.turn}   ${(rec ? L.stance.rec : L.stance.down).toUpperCase()}`);
    if (f.broken) this.text('label', 2, c['dangerText'] ?? 0, x0 + 260, P.meta, L.broken);
    // A person inside the horror (combat.host): the warning until a part is destroyed, then ENRAGED (she is lost).
    const host = entityById(run.ctx.data, f.entityId)?.combat?.host;
    const [hx, hy, hw] = view.picture as [number, number, number, number];
    if (host && f.enraged) {
      this.text('text', 2, c['dangerText'] ?? 0, x0 + 180, P.name, L.enraged);
      this.text('label', 2, c['dangerText'] ?? 0, hx + hw / 2, hy + 52, `${host.name.toUpperCase()}: ${L.hostLost}`, 'center');
    } else if (host) this.text('label', 2, c['good'] ?? 0, hx + hw / 2, hy + 52, L.hostHint, 'center');
    if (f.possessed) this.text('label', 2, c['dangerText'] ?? 0, x0 + 340, P.meta, `${L.possessed} ${f.possessed.turns}`);
    else if (f.comingBack) this.text('label', 2, c['dangerText'] ?? 0, x0 + 340, P.meta, L.comingBack);
    // CAPTURE in progress: SP REC with its three segments (docs/UI_HAUNTING.md "Finishers").
    if (f.capture > 0) {
      const n = gameData.combat.finishers.captureTurns;
      this.text('text', 2, c['dangerText'] ?? 0, 260, view.rec.text[1] ?? 0, L.capture);
      for (let i = 0; i < n; i++) g.fillStyle(i < f.capture ? (c['danger'] ?? 0) : (c['empty'] ?? 0), 1).fillRect(350 + i * 22, (view.rec.text[1] ?? 0) + 2, 18, 10);
    }
    // EXORCISE: the picture burns white for a moment.
    if (this.time.now < this.burnUntil) {
      const [px0, py0, pw0, ph0] = view.picture as [number, number, number, number];
      g.fillStyle(c['line'] ?? 0, 1).fillRect(px0, py0, pw0, ph0);
    }
    // Range track.
    this.text('label', 2, c['dim'] ?? 0, x0, P.range, L.range);
    gameData.combat.bands.forEach((b, i) => {
      const x = x0 + 80 + i * 92;
      g.fillStyle(i === f.band ? (c['danger'] ?? 0) : (c['box'] ?? 0), 1).fillRect(x, P.range - 2, 86, 18);
      this.text('label', 2, i === f.band ? (c['background'] ?? 0) : (c['dim'] ?? 0), x + 43, P.range, b, 'center');
    });
    this.drawMarker(f, env, x0, P.range + 17);
    // What it shows next (it lies at low Nerve: the letters swap). When the fight is over, the outcome is shown here
    // instead, out of the picture's way (the human, 12 Nov 2026: the big box in the middle was obnoxious).
    g.fillStyle(c['background'] ?? 0, 1).fillRect(x0, P.intent, P.right - x0, 72);
    if (f.outcome !== null) {
      g.fillStyle(f.outcome === 'lost' ? (c['danger'] ?? 0) : (c['line'] ?? 0), 1).fillRect(x0, P.intent, P.right - x0, 2).fillRect(x0, P.intent + 70, P.right - x0, 2);
      this.text('label', 2, c['dim'] ?? 0, x0 + 8, P.intent + 6, T.labels.over);
      this.text('text', 3, f.outcome === 'lost' ? (c['dangerText'] ?? 0) : (c['line'] ?? 0), x0 + 8, P.intent + 30, (L.outcomes as Record<string, string>)[f.outcome] ?? f.outcome);
      this.text('label', 2, c['dim'] ?? 0, P.right - 8, P.intent + 6, L.back, 'right');
    } else {
    this.text('label', 2, c['dim'] ?? 0, x0 + 8, P.intent + 6, L.shows);
    const shown = (L.intents as Record<string, string>)[f.shownNext] ?? f.shownNext;
    const lowNerve = s.meters.nerve <= gameData.combat.hit.lowNerveAt;
    // Della sees through the lie: the true intent, unscrambled, and her word for it.
    const warned = f.warned === true;
    this.text('text', 3, c['dangerText'] ?? 0, x0 + 8, P.intent + 30, lowNerve && !warned ? scramble(`! ${shown}`) : `! ${shown}`);
    if (warned) this.text('label', 2, c['good'] ?? 0, P.right - 8, P.intent + 6, T.labels.warned.replace('{name}', (env?.companion?.name ?? '').toUpperCase()), 'right');
    }
    // A played tape's rule on this fight: its eyes in the corner of the picture, its name under them.
    if (f.rule) this.text('label', 2, c['dangerText'] ?? 0, 784, 60, `${T.labels.rule}: ${f.rule}`, 'right');
    // Its parts.
    this.text('label', 2, c['dim'] ?? 0, x0, P.horror, L.horror);
    PARTS.forEach((id, i) => {
      const p = f.parts[id];
      if (!p) return;
      const y = P.horror + 22 + i * P.row;
      const aimed = id === this.target && rec;
      // A host's part one hit from destroyed shows red (destroy it and she is lost).
      const lastHit = host !== undefined && !f.enraged && id !== 'torso' && p.hp > 0 && p.hp <= 1;
      this.text('label', 2, p.hp <= 0 ? (c['empty'] ?? 0) : aimed || lastHit ? (c['dangerText'] ?? 0) : (c['line'] ?? 0), x0, y, (L.parts as Record<string, string>)[id] ?? id);
      this.bar(x0 + 90, y + 1, P.barWidth, p.hp, p.max, lastHit ? (c['danger'] ?? 0) : (c['line'] ?? 0));
    });
    // Your body.
    this.text('label', 2, c['dim'] ?? 0, x0 + 300, P.horror, L.you);
    PARTS.forEach((id, i) => {
      const p = f.body[id];
      if (!p) return;
      const y = P.horror + 22 + i * P.row;
      const bleeding = f.bleeding.includes(id);
      this.text('label', 2, bleeding ? (c['dangerText'] ?? 0) : (c['line'] ?? 0), x0 + 300, y, (L.parts as Record<string, string>)[id] ?? id);
      this.bar(x0 + 370, y + 1, 80, p.hp, p.max, bleeding ? (c['danger'] ?? 0) : (c['good'] ?? 0));
    });
    if (f.bleeding.length > 0) this.text('label', 2, c['dangerText'] ?? 0, x0 + 300, P.horror + 22 + 5 * P.row, L.bleeding);
    if (f.painkillers > 0) this.text('label', 2, c['good'] ?? 0, x0 + 390, P.horror + 22 + 5 * P.row, `${L.pills} ${f.painkillers}`);
    // Meters and the reel.
    const my = P.meters;
    this.text('label', 2, c['dim'] ?? 0, x0, my, L.nerve);
    this.bar(x0 + 90, my + 1, P.barWidth, Math.round(s.meters.nerve), 10, c['line'] ?? 0);
    this.text('label', 2, c['dim'] ?? 0, x0, my + 22, L.battery);
    this.bar(x0 + 90, my + 23, P.barWidth, Math.round(meterValue(s, 'battery') / 10), 10, c['line'] ?? 0);
    this.text('label', 2, c['dim'] ?? 0, x0 + 300, my, L.reel);
    for (let i = 0; i < gameData.combat.reel.max; i++) {
      g.fillStyle(i < f.reel ? (c['danger'] ?? 0) : (c['empty'] ?? 0), 1).fillCircle(x0 + 370 + i * 20, my + 6, 6);
    }

    // Cards: yours, or hers when it is her pick.
    this.cards = [];
    const C = view.cards;
    if (this.phase === 'companion' && env) this.drawCompanionCards(f, env);
    else {
    this.text('label', 2, c['dim'] ?? 0, C.move[0] ?? 0, (C.move[1] ?? 0) - 2, L.move);
    MOVE_ORDER.forEach((m, i) => {
      const x = (C.move[0] ?? 0) + 64 + i * (C.w + C.gap);
      const y = C.move[1] ?? 0;
      const bad = env ? turnProblem(f, { move: m, main: 'none', target: null, item: null }, env) : 'over';
      // GRAPPLED: backing off is a roll to tear free (game.combat.grappleEscape); every card shows its real odds.
      const sub = m === 'stance' ? (rec ? 'DOWN' : 'UP') : m === 'back' && f.band === 3 ? `${gameData.combat.grappleEscape}%` : '';
      this.card(x, y, `${keyOf(view.keys.moves, m)}`, (L.moves as Record<string, string>)[m] ?? m, sub, this.move === m, bad !== null);
      this.cards.push({ kind: 'move', id: m, rect: [x, y, C.w, C.h] });
    });
    this.text('label', 2, c['dim'] ?? 0, C.main[0] ?? 0, (C.main[1] ?? 0) - 2, L.action);
    const order: Main[] = f.possessed ? [...(f.possessed.powers as Main[]), ...POSSESSED_ORDER] : MAIN_ORDER;
    order.forEach((m, i) => {
      const x = (C.main[0] ?? 0) + 64 + (i % C.perRow) * (C.mainW + C.gap);
      const y = (C.main[1] ?? 0) + Math.floor(i / C.perRow) * (C.h + C.gap);
      let sub = '';
      if (env && m === 'attack') {
        const w = swingWeapon({ ...f, stance: this.move === 'stance' ? (f.stance === 'rec' ? 'down' : 'rec') : f.stance }, env);
        sub = `${(w.id ? (run.ctx.data.items.items.find((it) => it.id === w.id)?.name ?? '') : 'FISTS').split(' ').pop()?.slice(0, 6) ?? ''} ${hitChance(f, w.w, this.target, this.move === 'hold', env)}%`;
      }
      if (m === 'throw' && this.throwItem) {
        const it = run.ctx.data.items.items.find((x) => x.id === this.throwItem);
        const w = it?.weapon;
        sub = `${(it?.name ?? '').split(' ').pop()?.slice(0, 6) ?? ''}${env && w ? ` ${hitChance(f, w, this.target, this.move === 'hold', env)}%` : ''}`;
      }
      if (m === 'light') sub = `${L.battery} -${gameData.combat.light.battery}`;
      if (MAINS.includes(m) && ['rewind', 'pause', 'fastForward', 'tracking'].includes(m)) sub = `REEL ${(gameData.combat.reel.costs as Record<string, number>)[m] ?? ''}`;
      if (m === 'possess') sub = this.tapeItem ? (run.ctx.data.items.items.find((it) => it.id === this.tapeItem)?.name.split(' ').pop() ?? '') : '';
      const bad = env ? turnProblem(f, { move: this.move, main: m, target: null, item: m === 'throw' ? this.throwItem : m === 'possess' ? this.tapeItem : null }, env) : 'over';
      const powerAt = f.possessed ? f.possessed.powers.indexOf(m) : -1;
      this.card(x, y, powerAt >= 0 ? (POWER_KEYS[powerAt] ?? '') : keyOf(view.keys.mains, m), (L.mains as Record<string, string>)[m] ?? m, sub.toUpperCase().slice(0, 10), this.main === m, bad !== null, C.mainW);
      this.cards.push({ kind: 'main', id: m, rect: [x, y, C.mainW, C.h] });
    });
    }
    this.drawTurns(f, env);
    this.text('label', 2, c['line'] ?? 0, W - 16, H - 22, `${rec && s.fight ? `${L.aim}   ` : ''}${L.enter}`, 'right');
    for (let i = this.textAt; i < this.texts.length; i++) this.texts[i]?.setVisible(false);
  }

  private card(x: number, y: number, key: string, label: string, sub: string, on: boolean, bad: boolean, w = view.cards.w): void {
    const g = this.g as Phaser.GameObjects.Graphics;
    const c = this.col;
    const h = view.cards.h;
    g.fillStyle(on ? (c['cardOn'] ?? 0) : bad ? (c['cardDim'] ?? 0) : (c['card'] ?? 0), 1).fillRect(x, y, w, h);
    if (on) g.fillStyle(c['danger'] ?? 0, 1).fillRect(x, y, w, 2).fillRect(x, y + h - 2, w, 2);
    const tint = bad ? (c['empty'] ?? 0) : (c['line'] ?? 0);
    this.text('label', 2, bad ? (c['empty'] ?? 0) : (c['dangerText'] ?? 0), x + 6, y + 6, key);
    this.text('label', 2, tint, x + 6, y + 22, label);
    if (sub) this.text('label', 2, bad ? tint : (c['good'] ?? 0), x + 6, y + 38, sub);
  }

  /** The fight's view for the test hook. */
  view(): { open: boolean; ready: boolean; band: string; turn: number; stance: string; shown: string; outcome: string | null; parts: Record<string, number>; body: Record<string, number>; reel: number; move: string; main: string; target: string; lines: string[] } | null {
    const run = this.run;
    const f = run?.state().fight ?? this.lastFight;
    if (!run || !f) return null;
    return {
      open: run.state().fight !== null,
      ready: this.portrait !== null,
      band: bandName(run.ctx.data.game.combat!, f.band),
      turn: f.turn,
      stance: f.stance,
      shown: f.shownNext,
      outcome: f.outcome,
      parts: Object.fromEntries(Object.entries(f.parts).map(([k, v]) => [k, v.hp])),
      body: Object.fromEntries(Object.entries(f.body).map(([k, v]) => [k, v.hp])),
      reel: f.reel,
      move: this.move,
      main: this.main,
      target: this.target,
      lines: f.lines.map((l) => l.text),
    };
  }
}

/** The aim brackets: viewfinder corners in red around the part. */
function aim(g: Phaser.GameObjects.Graphics, r: readonly number[], colour: number): void {
  const [x = 0, y = 0, w = 0, h = 0] = r;
  const a = Math.max(6, Math.min(16, Math.floor(Math.min(w, h) / 3)));
  g.fillStyle(colour, 1);
  g.fillRect(x, y, a, 2).fillRect(x, y, 2, a);
  g.fillRect(x + w - a, y, a, 2).fillRect(x + w - 2, y, 2, a);
  g.fillRect(x, y + h - 2, a, 2).fillRect(x, y + h - a, 2, a);
  g.fillRect(x + w - a, y + h - 2, a, 2).fillRect(x + w - 2, y + h - a, 2, a);
}

/** Black goo on the lens: a fixed spatter of hard-edged blobs with a dull rim (no partial alpha). */
function goo(g: Phaser.GameObjects.Graphics, pic: [number, number, number, number], ink: number, rim: number): void {
  const [x, y] = pic;
  const blobs: [number, number, number][] = [
    [140, 70, 38], [190, 110, 22], [110, 140, 16], [520, 60, 30], [560, 92, 14], [600, 400, 26], [170, 420, 18], [470, 130, 10],
  ];
  for (const [bx, by, r] of blobs) {
    g.fillStyle(rim, 1).fillCircle(x + bx, y + by, r + 2);
    g.fillStyle(ink, 1).fillCircle(x + bx, y + by, r);
    g.fillStyle(ink, 1).fillRect(x + bx - 2, y + by, 4, r + 18);
  }
}

/** Swaps a few letters (the OSD lying at low Nerve). Uses Math.random: a view effect only, never the kit's RNG. */
function scramble(s: string): string {
  const chars = [...s];
  const n = Math.floor(Math.random() * 3);
  for (let i = 0; i < n; i++) {
    const k = 2 + Math.floor(Math.random() * Math.max(1, chars.length - 2));
    chars[k] = '#?%&'[Math.floor(Math.random() * 4)] ?? '?';
  }
  return chars.join('');
}
