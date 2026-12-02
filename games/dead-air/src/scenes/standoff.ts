// The Standoff scene (spec standoff, Req 8; design D14): launched over a sleeping scene with that scene's LiveRun. The
// picture, the panel and the cards read the open standoff and the kit's plans; keys send the kit's Commands. When the
// standoff closes it shows the outcome; Enter stops this scene and wakes the one it came from.
import Phaser from 'phaser';
import { handOf, meterValue, sheetOf, soundOf, standoffEnv, walletOf, type OpenStandoff, type StandoffEnv } from 'horror-kit';
import gameData from '../../data/game.json';
import { getManifests } from '../assets/manifests.ts';
import { assetUrls } from '../assets/asset-urls.ts';
import { standoffLayout as layout, standoffSceneOf, standoffWords as words } from '../data/standoff-data.ts';
import { setStandoffReader } from '../dev/test-hook.ts';
import { loopSfx, playSfx, queueSfx, unloadSfx } from '../stage/sfx.ts';
import { loadTheme } from '../stage/theme.ts';
import type { LiveRun } from './live-run.ts';
import { camcorderConfig } from './sandbox-data.ts';
import { StandoffCards } from './standoff-cards.ts';
import { StandoffPanel } from './standoff-panel.ts';
import { StandoffPicture } from './standoff-picture.ts';
import { standoffReader } from './standoff-reader.ts';
import { standoffUi, type StandoffUi } from './standoff-ui.ts';

export interface StandoffInit {
  run: LiveRun;
  /** The scene key to wake when the standoff ends. */
  from: string;
}

export const STANDOFF_SCENE = 'standoff';

export class StandoffScene extends Phaser.Scene {
  run: LiveRun | null = null;
  from = '';
  env: StandoffEnv | null = null;
  /** The open standoff as last drawn (kept to show the end of it). */
  last: OpenStandoff | null = null;
  ended = false;
  itemChoice: string | null = null;
  picture: StandoffPicture | null = null;
  panel: StandoffPanel | null = null;
  cards: StandoffCards | null = null;
  private ui: StandoffUi | null = null;
  private outcome: Phaser.GameObjects.BitmapText[] = [];
  private outcomeBox: Phaser.GameObjects.Graphics | null = null;
  private loadedSheet: string | null = null;
  private loadedSfx: string[] = [];
  private soundRound = 0;
  private loop: Phaser.Sound.BaseSound | null = null;
  private dirty = true;
  private readonly presses: string[] = [];
  private cleanup: (() => void)[] = [];

  constructor() {
    super(STANDOFF_SCENE);
  }

  init(data: StandoffInit): void {
    this.run = data.run;
    this.from = data.from;
    this.last = null;
    this.ended = false;
    this.itemChoice = null;
    this.dirty = true;
    this.loadedSheet = null;
    this.loadedSfx = [];
    this.soundRound = 0;
    this.loop = null;
  }

  preload(): void {
    const s = this.run?.state().pendingStandoff;
    const scene = s ? standoffSceneOf(this.run!.ctx.data, s.entityId, s.where) : null;
    // A scene that isn't an area may launch a standoff whose sheet it didn't load (design D18): load it here.
    if (scene && !this.textures.exists(scene.sheet)) {
      const sheet = sheetOf(getManifests().sprites, scene.sheet);
      this.load.spritesheet(sheet.key, assetUrls.url(`sprites/sheets/${sheet.image}`), { frameWidth: sheet.frameWidth, frameHeight: sheet.frameHeight });
      this.loadedSheet = sheet.key;
    }
    if (scene && queueSfx(this, getManifests().audio, scene.sfx)) this.loadedSfx.push(scene.sfx);
  }

  create(): void {
    const run = this.run;
    const s = run?.state().pendingStandoff;
    const env = s && run ? standoffEnv(run.ctx.data, s.entityId) : null;
    const scene = s && run ? standoffSceneOf(run.ctx.data, s.entityId, s.where) : null;
    if (!run || !s || !env || !scene) {
      console.error('NIGHT STRINGER: the Standoff scene opened without an open standoff');
      this.scene.stop();
      if (this.from) this.scene.wake(this.from);
      return;
    }
    this.env = env;
    const theme = loadTheme(gameData.theme);
    const uiLayer = this.add.layer();
    const ui = standoffUi(this, uiLayer, theme, layout);
    this.ui = ui;
    const frames = sheetOf(getManifests().sprites, scene.sheet).frames;
    this.picture = new StandoffPicture(ui, theme, camcorderConfig, scene.sheet, frames, camcorderConfig.osd.labels.rec);
    const uiCam = this.cameras.add(0, 0, this.scale.width, this.scale.height);
    uiCam.roundPixels = true;
    this.cameras.main.ignore(uiLayer);
    uiCam.ignore(this.picture.layer);
    this.panel = new StandoffPanel(ui, words, env.block.reach.length);
    this.cards = new StandoffCards(ui, words, env.rules.actions.length);
    this.outcomeBox = this.add.graphics();
    uiLayer.add(this.outcomeBox);
    this.outcome = [ui.text('big', 'line', 0, layout.outcome.at[1]), ui.text('small', 'dim', 0, layout.outcome.back[1])];

    this.cleanup.push(run.onChange(() => (this.dirty = true)));
    const listener = (e: KeyboardEvent): void => {
      if (e.repeat) return;
      this.presses.push(e.code);
      if (e.code === 'Enter' || e.code.startsWith('Digit') || e.code.startsWith('Arrow')) e.preventDefault();
    };
    window.addEventListener('keydown', listener);
    this.cleanup.push(() => window.removeEventListener('keydown', listener));
    // F9 (scale mode) stays with the sleeping scene's listener; a second one here toggled twice (spec slice-check).
    // Context7 (input skill, 4.2.1): a scene-level pointerdown gives the pointer in game pixels; a click plays the card
    // under it, or goes back once the standoff is over.
    const click = (p: Phaser.Input.Pointer): void => {
      if (this.ended) this.presses.push('Enter');
      else {
        const action = this.cards?.actionAt(p.x, p.y) ?? null;
        if (action) this.presses.push(`card:${action}`);
      }
    };
    this.input.on(Phaser.Input.Events.POINTER_DOWN, click);
    this.cleanup.push(() => this.input.off(Phaser.Input.Events.POINTER_DOWN, click));
    setStandoffReader(standoffReader(this));

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const c of this.cleanup) c();
      this.cleanup = [];
      this.presses.length = 0;
      setStandoffReader(null);
      this.picture?.destroy();
      this.panel?.destroy();
      this.cards?.destroy();
      for (const t of this.outcome) t.destroy();
      this.outcomeBox?.destroy();
      this.outcomeBox = null;
      uiLayer.destroy();
      if (this.loadedSheet && this.textures.exists(this.loadedSheet)) this.textures.remove(this.loadedSheet);
      this.loop?.destroy();
      this.loop = null;
      unloadSfx(this, this.loadedSfx);
      this.picture = null;
      this.panel = null;
      this.cards = null;
      this.ui = null;
    });
  }

  update(): void {
    const run = this.run;
    if (!run || !this.ui) return;
    for (const code of this.presses) this.press(code);
    this.presses.length = 0;
    if (this.dirty) {
      this.dirty = false;
      this.redraw();
    }
  }

  private press(code: string): void {
    const run = this.run;
    const env = this.env;
    if (!run || !env) return;
    if (this.ended) {
      if (code === 'Enter') this.back();
      return;
    }
    if (code === 'Enter') {
      run.send({ type: 'standoffEndRound' });
      return;
    }
    if (code.startsWith('card:')) {
      this.play(code.slice(5));
      return;
    }
    if (code === 'ArrowLeft' || code === 'ArrowRight' || code === 'KeyA' || code === 'KeyD') {
      this.cycleItem(code === 'ArrowLeft' || code === 'KeyA' ? -1 : 1);
      return;
    }
    const action = env.rules.actions.find((a) => `Digit${a.key}` === code || `Numpad${a.key}` === code);
    if (action) this.play(action.id);
  }

  /** Plays a card (keys and, from task 9, the mouse). */
  play(actionId: string): void {
    const run = this.run;
    const s = run?.state().pendingStandoff;
    const env = this.env;
    if (!run || !s || !env || this.ended) return;
    const card = handOf(s, env, walletOf(run.state(), run.ctx.data), this.itemChoice).find((c) => c.action.id === actionId);
    if (!card) return;
    run.send(card.item !== null ? { type: 'standoffAct', action: actionId, item: card.item } : { type: 'standoffAct', action: actionId });
  }

  private cycleItem(dir: -1 | 1): void {
    const run = this.run;
    const s = run?.state().pendingStandoff;
    if (!run || !s || !this.env) return;
    const card = handOf(s, this.env, walletOf(run.state(), run.ctx.data), this.itemChoice).find((c) => c.items.length > 0);
    if (!card || card.items.length < 2) return;
    const i = card.items.indexOf(card.item ?? '');
    this.itemChoice = card.items[(i + dir + card.items.length) % card.items.length] ?? null;
    this.dirty = true;
  }

  private redraw(): void {
    const run = this.run;
    const env = this.env;
    const ui = this.ui;
    if (!run || !env || !ui || !this.picture || !this.panel || !this.cards) return;
    const state = run.state();
    const open = state.pendingStandoff;
    const closed = state.lesser.last;
    if (open) this.last = structuredClone(open);
    else if (this.last && closed && closed.entityId === this.last.entityId) {
      // The end as it was: the final Hold, Reach and round lines (the card that ended it included).
      this.last = { ...this.last, hold: closed.hold, reach: closed.reach, lines: structuredClone(closed.lines), played: [] };
    }
    const s = this.last;
    if (!s) return;
    if (!open && !this.ended) this.ended = true;
    const data = run.ctx.data;
    const g = data.game;
    const w = walletOf(state, data);
    const itemName = (id: string): string => data.items.items.find((i) => i.id === id)?.name ?? id;
    const area = data.area.areas.find((a) => a.id === state.call);
    const entity = data.entity.entities.find((e) => e.id === s.entityId);
    if (open && open.round !== this.soundRound) this.roundSound(open.round);
    this.picture.draw(s, words);
    this.panel.draw({
      s,
      env,
      words,
      name: entity?.name ?? s.entityId,
      where: [area?.name, s.where.replace(/-/g, ' ')].filter(Boolean).join(', '),
      meters: {
        nerve: state.meters.nerve,
        nerveMax: g.meters.nerve.max,
        static: state.meters.static,
        staticMax: g.meters.static.max,
        battery: meterValue(state, 'battery'),
        batteryMax: g.meters.battery.max,
        tape: meterValue(state, 'tape'),
        tapeMax: g.start.cassetteMinutes,
      },
      itemName,
    });
    this.cards.draw(open ? handOf(s, env, w, this.itemChoice) : [], s, env, w, words, itemName);
    const [title, back] = this.outcome;
    this.outcomeBox?.clear();
    if (this.ended && title && back) {
      const outcome = state.lesser.last?.outcome ?? null;
      const [bx, by, bw, bh] = layout.outcome.box;
      this.outcomeBox?.fillStyle(ui.colour('intentBox'), 1).fillRect(bx, by, bw, bh);
      this.outcomeBox?.fillStyle(ui.colour('danger'), 1).fillRect(bx, by, bw, 1).fillRect(bx, by + bh - 1, bw, 1).fillRect(bx, by, 1, bh).fillRect(bx + bw - 1, by, 1, bh);
      title.setText(outcome ? (words.outcomes[outcome] ?? outcome).toUpperCase() : '');
      title.x = Math.round(layout.outcome.at[0] - title.width / 2);
      back.setText(words.back);
      back.x = Math.round(layout.outcome.back[0] - back.width / 2);
    } else {
      title?.setText('');
      back?.setText('');
    }
  }

  /** The scene's sfx once per round; a looping sfx loops for the whole standoff (Req 8.4). */
  private roundSound(round: number): void {
    this.soundRound = round;
    const s = this.run?.state().pendingStandoff;
    const key = s && this.run ? standoffSceneOf(this.run.ctx.data, s.entityId, s.where)?.sfx : undefined;
    if (!key) return;
    if (soundOf(getManifests().audio, key).loop) {
      this.loop ??= loopSfx(this, key);
      return;
    }
    playSfx(this, key);
  }

  private back(): void {
    const from = this.from;
    this.scene.stop();
    if (from) this.scene.wake(from);
  }
}
