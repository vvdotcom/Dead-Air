// The shelf in the lab (the human, 12 Nov 2026: "the capture -> sell / possess choice has to be visible as a dilemma,
// not a menu. Make the tape itself the decision object"). E at the lab door in the lobby: every horror of the tower
// has a slot; a captured one stands in it as its tape. W/S lifts a tape off the shelf into the middle, between the
// two ways out: on the left the Vendor's hand (A: SELL, rent; the slot stays empty and its floor goes quiet), on the
// right the open camcorder (D: PLAY; its eyes on your OSD and its rule yours on the next floor). Either way the tape
// is gone. The tape slides into the hand or the camera before the kit command (`sellTape`, `playTape`) is sent.
// Drawn on the camcorder's overlay layer; every number and word is game.json `towerView.shelf`.
import Phaser from 'phaser';
import { borrowedRule, themeColour, type Theme } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { itemKey } from './area-bag.ts';
import type { AreaParts } from './area.ts';
import type { PressAction } from './area-keys.ts';
import { camcorderConfig } from './sandbox-data.ts';
import { TextPool } from './sale-draw.ts';
import { slotState, TOWER } from './tower.ts';
import { playSfx } from '../stage/sfx.ts';

const S = TOWER.shelf;
const L = S.labels;
const KEYS = { vendor: 'shelf-vendor', camcorder: 'shelf-camcorder', eyes: 'shelf-eyes' } as const;

/** Queues the shelf's pictures (Area preload). */
export function preloadShelf(scene: Phaser.Scene): void {
  for (const [name, key] of Object.entries(KEYS)) if (!scene.textures.exists(key)) scene.load.image(key, assetUrls.url(`ui/shelf/${name}.png`));
}

export class AreaShelf {
  private readonly scene: Phaser.Scene;
  private readonly parts: AreaParts;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly texts: TextPool;
  private readonly col: Record<string, number>;
  private readonly tapes: Phaser.GameObjects.Image[] = [];
  private readonly lifted: Phaser.GameObjects.Image;
  private readonly vendor: Phaser.GameObjects.Image;
  private readonly camcorder: Phaser.GameObjects.Image;
  private openNow = false;
  private pick = 0;
  /** The tape on its way: into the hand (-1) or the camera (1), and how far (0..1). */
  private push: { dir: -1 | 1; t: number } | null = null;
  private wasA = false;
  private wasD = false;
  /** The last decision, for the hook: 'sold' or 'played' and the horror. */
  last: { what: 'sold' | 'played'; entity: string } | null = null;

  constructor(scene: Phaser.Scene, parts: AreaParts, theme: Theme) {
    this.scene = scene;
    this.parts = parts;
    this.col = Object.fromEntries(Object.entries(TOWER.colours).map(([k, v]) => [k, themeColour(theme, v)]));
    const layer = parts.camcorder.overlay;
    this.g = scene.add.graphics();
    layer.add(this.g);
    for (let i = 0; i < S.slots.length; i++) {
      const im = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
      layer.add(im);
      this.tapes.push(im);
    }
    this.vendor = scene.add.image(S.vendor[0] ?? 0, S.vendor[1] ?? 0, KEYS.vendor).setOrigin(0, 0).setVisible(false);
    this.camcorder = scene.add.image(S.camcorder[0] ?? 0, S.camcorder[1] ?? 0, KEYS.camcorder).setOrigin(0, 0).setVisible(false);
    this.lifted = scene.add.image(0, 0, '__DEFAULT').setVisible(false);
    layer.add(this.vendor);
    layer.add(this.camcorder);
    layer.add(this.lifted);
    this.texts = new TextPool(scene, layer, camcorderConfig.osd.fonts, this.c('outline'));
    this.draw();
  }

  private c(k: string): number {
    return this.col[k] ?? 0;
  }

  isOpen(): boolean {
    return this.openNow;
  }

  open(): void {
    this.openNow = true;
    // Start on the first tape on the shelf.
    const i = S.slots.findIndex((s) => this.state(s.entity) === 'onTape');
    this.pick = Math.max(0, i);
    this.draw();
  }

  close(): void {
    if (this.push) return;
    this.openNow = false;
    this.draw();
  }

  private state(entity: string): ReturnType<typeof slotState> {
    const { run } = this.parts;
    return slotState(run.state(), run.ctx.data, entity);
  }

  private tapeOf(entity: string): string | null {
    return this.parts.run.ctx.data.entity.entities.find((e) => e.id === entity)?.combat?.cursedTape ?? null;
  }

  /** A press while the shelf is open; true when it was the shelf's. */
  press(p: PressAction): boolean {
    if (!this.openNow) return false;
    if (this.push) return true;
    const step = (d: number): void => {
      for (let k = 1; k <= S.slots.length; k++) {
        const i = (this.pick + d * k + S.slots.length * 4) % S.slots.length;
        if (this.state(S.slots[i]?.entity ?? '') === 'onTape') {
          this.pick = i;
          return;
        }
      }
    };
    if (p === 'close') this.close();
    else if (p === 'up') step(-1);
    else if (p === 'down') step(1);
    this.draw();
    return true;
  }

  /** Every frame while open: A and D push the lifted tape one way or the other. */
  step(dt: number, aDown: boolean, dDown: boolean): void {
    if (!this.openNow) return;
    const slot = S.slots[this.pick];
    const ready = slot !== undefined && this.state(slot.entity) === 'onTape';
    if (!this.push && ready) {
      if (aDown && !this.wasA) this.push = { dir: -1, t: 0 };
      else if (dDown && !this.wasD) this.push = { dir: 1, t: 0 };
    }
    this.wasA = aDown;
    this.wasD = dDown;
    if (this.push && slot) {
      this.push.t += dt / S.pushSeconds;
      if (this.push.t >= 1) {
        const tape = this.tapeOf(slot.entity);
        const dir = this.push.dir;
        this.push = null;
        if (tape) {
          const ok = this.parts.run.send({ type: dir < 0 ? 'sellTape' : 'playTape', itemId: tape });
          if (ok) {
            this.last = { what: dir < 0 ? 'sold' : 'played', entity: slot.entity };
            // On to the next tape still on the shelf (it stays on the empty slot when there is none).
            const next = S.slots.findIndex((x) => this.state(x.entity) === 'onTape');
            if (next >= 0) this.pick = next;
            if (dir > 0) this.parts.camcorder.burst();
            const sfx = dir < 0 ? 'static_burst' : 'sting_reveal';
            if (this.scene.cache.audio.exists(sfx)) playSfx(this.scene, sfx);
          }
        }
      }
      this.draw();
    }
  }

  /** Redraws the shelf (or clears it when closed). */
  draw(): void {
    const g = this.g;
    const t = this.texts;
    const { run } = this.parts;
    g.clear();
    t.begin();
    const show = this.openNow;
    this.vendor.setVisible(show);
    this.camcorder.setVisible(show);
    this.lifted.setVisible(false);
    for (const im of this.tapes) im.setVisible(false);
    if (show) {
      g.fillStyle(this.c('shade'), 0.95).fillRect(0, 0, 1280, 720);
      t.text('text', 2, this.c('text'), 640, 54, L.title, 'center');
      t.text('label', 2, this.c('dim'), 640, 86, L.sub, 'center');
      // the shelf: a plank on two brackets, a slot per horror
      const [px, py, pw, ph] = S.plank as [number, number, number, number];
      g.fillStyle(this.c('ink'), 1).fillRect(px + 30, py + ph, 10, 40).fillRect(px + pw - 40, py + ph, 10, 40);
      g.fillStyle(this.c('dark'), 1).fillRect(px, py, pw, ph);
      g.fillStyle(this.c('dim'), 1).fillRect(px, py, pw, 2);
      const left = px + (pw - S.slots.length * S.slotW) / 2;
      S.slots.forEach((slot, i) => {
        const cx = left + i * S.slotW + S.slotW / 2;
        const st = this.state(slot.entity);
        const tape = this.tapeOf(slot.entity);
        const lifting = i === this.pick && st === 'onTape';
        if (st === 'onTape' && tape && !lifting && this.scene.textures.exists(itemKey(tape))) {
          this.tapes[i]?.setTexture(itemKey(tape)).setOrigin(0.5, 1).setPosition(cx, py).setScale(S.tapeScale).setVisible(true);
        } else {
          // the empty place: a cleaner rectangle in the dust where a tape stood
          const w = 72 * S.tapeScale * 0.5;
          g.lineStyle(2, st === 'none' ? this.c('ink') : this.c('dim'), 1).strokeRect(cx - w / 2, py - 72 * S.tapeScale * 0.8, w, 72 * S.tapeScale * 0.8);
        }
        const word = st === 'onTape' ? L.onTape : st === 'sold' ? L.sold : st === 'played' ? L.played : L.none;
        const parts2 = slot.label.split('  ');
        t.text('label', 2, i === this.pick && st === 'onTape' ? this.c('pick') : this.c('text'), cx, py + ph + 10, parts2[0] ?? '', 'center');
        t.text('label', 1, this.c('dim'), cx, py + ph + 28, parts2[1] ?? '', 'center');
        t.text('label', 1, st === 'sold' ? this.c('lit') : st === 'played' ? this.c('pick') : this.c('dim'), cx, py + ph + 42, word, 'center');
      });
      const slot = S.slots[this.pick];
      const tape = slot ? this.tapeOf(slot.entity) : null;
      const ready = slot !== undefined && this.state(slot.entity) === 'onTape' && tape !== null;
      const [lx, ly] = S.lifted as [number, number];
      if (ready && tape && this.scene.textures.exists(itemKey(tape))) {
        // The decision object: the tape, lifted, between the hand and the camera; pushed, it slides and shrinks into one.
        const k = this.push ? Phaser.Math.Easing.Cubic.In(this.push.t) : 0;
        const tx = this.push ? (this.push.dir < 0 ? (S.vendor[0] ?? 0) + 200 : (S.camcorder[0] ?? 0) + 110) : lx;
        const ty = this.push ? (this.push.dir < 0 ? (S.vendor[1] ?? 0) + 60 : (S.camcorder[1] ?? 0) + 40) : ly;
        const sway = this.push ? 0 : Math.sin(this.scene.time.now / 400) * 3;
        this.lifted.setTexture(itemKey(tape)).setOrigin(0.5, 0.5).setPosition(lx + (tx - lx) * k, ly + (ty - ly) * k + sway).setScale(S.liftedScale * (1 - k * 0.7)).setVisible(true);
        const rule = run.ctx.data.entity.entities.find((e) => e.id === slot?.entity)?.combat?.tapeRule;
        const price = `$${Math.round((gameData.combat.finishers.price ?? 0) / 100)}`;
        const vx = (S.vendor[0] ?? 0) + 120;
        const vy = (S.vendor[1] ?? 0) - 80;
        t.text('text', 2, this.c('lit'), vx, vy, `A  ${L.sell}`, 'center');
        t.text('label', 2, this.c('text'), vx, vy + 30, `${price} ${L.sellWhat}`, 'center');
        t.text('label', 2, this.c('dim'), vx, vy + 54, `${slot?.label.split('  ')[0] ?? ''}: ${L.sellThen}`, 'center');
        const cx = (S.camcorder[0] ?? 0) + 120;
        const cy = (S.camcorder[1] ?? 0) - 100;
        t.text('text', 2, this.c('pick'), cx, cy, `${L.play}  D`, 'center');
        t.text('label', 2, this.c('text'), cx, cy + 30, rule?.name ?? '', 'center');
        t.text('label', 2, this.c('dim'), cx, cy + 54, L.playThen, 'center');
        t.text('label', 2, this.c('dim'), cx, cy + 74, L.playNext, 'center');
        t.text('label', 2, this.c('dim'), lx, ly + 110, L.never, 'center');
      } else {
        t.text('label', 2, this.c('dim'), 640, 440, L.empty, 'center');
      }
      // the line a judge should be able to repeat
      g.fillStyle(this.c('shade'), 1).fillRect(0, 640, 1280, 56);
      g.fillStyle(this.c('pick'), 1).fillRect(0, 640, 1280, 2);
      t.text('label', 2, this.c('text'), 640, 652, L.pitch, 'center');
      t.text('label', 2, this.c('dim'), 640, 676, L.keys, 'center');
    }
    t.end();
  }

  destroy(): void {
    this.g.destroy();
    this.texts.destroy();
    for (const im of this.tapes) im.destroy();
    this.lifted.destroy();
    this.vendor.destroy();
    this.camcorder.destroy();
  }
}

/** A played tape's eyes on the OSD while its rule lasts, blinking, with the rule's name under them. */
export class AreaEyes {
  private readonly scene: Phaser.Scene;
  private readonly parts: AreaParts;
  private readonly theme: Theme;
  private readonly eyes: Phaser.GameObjects.Image;
  private readonly texts: TextPool;
  private next = 3;
  private shut = 0;
  private shown = '';
  private blinks = 0;

  constructor(scene: Phaser.Scene, parts: AreaParts, theme: Theme) {
    this.scene = scene;
    this.parts = parts;
    this.theme = theme;
    const E = TOWER.eyes;
    this.eyes = scene.add.image(E.at[0] ?? 0, E.at[1] ?? 0, KEYS.eyes).setOrigin(0.5, 0.5).setScale(E.scale).setVisible(false);
    parts.camcorder.overlay.add(this.eyes);
    this.texts = new TextPool(scene, parts.camcorder.overlay, camcorderConfig.osd.fonts, themeColour(theme, 'K'));
  }

  step(dt: number): void {
    const { run } = this.parts;
    const rule = borrowedRule(run.state(), run.ctx.data);
    const E = TOWER.eyes;
    this.next -= dt;
    if (this.next <= 0) {
      this.shut = E.shut;
      this.blinks++;
      this.next = (E.blink[0] ?? 2) + ((this.blinks * 0.618) % 1) * ((E.blink[1] ?? 4) - (E.blink[0] ?? 2));
    }
    this.shut = Math.max(0, this.shut - dt);
    const key = rule ? `${rule.entityId}|${this.shut > 0}` : '';
    if (key === this.shown) return;
    this.shown = key;
    this.texts.begin();
    if (rule) {
      this.eyes.setTint(themeColour(this.theme, rule.eyes)).setVisible(this.shut <= 0);
      this.texts.text('label', 2, themeColour(this.theme, rule.eyes), E.at[0] ?? 0, (E.at[1] ?? 0) + 22, rule.name, 'center');
    } else this.eyes.setVisible(false);
    this.texts.end();
    void this.scene;
  }

  destroy(): void {
    this.eyes.destroy();
    this.texts.destroy();
  }
}
