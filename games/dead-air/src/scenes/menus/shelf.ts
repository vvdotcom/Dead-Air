// The tape shelf (spec save-load Req 2.2, 3.2, 4.2): bg_tape_shelf with the four tapes (slot rects in game.json
// save.screen), each label printed with its night and cash, BLANK, or DAMAGED TAPE. At home (the Dusk screen) R
// records the run on the picked tape (R again to record over it; AUTO records itself at every Dusk); Enter plays a
// tape back to that night's Dusk; B plays a damaged tape's older recording (.bak). From the title: play only.
import Phaser from 'phaser';
import { isSlotId, type SlotId } from 'horror-kit';
import gameData from '../../../data/game.json';
import { assetUrls } from '../../assets/asset-urls.ts';
import { playTape, readShelf, recordTape, type ShelfTape } from '../../save/tapes.ts';
import { DUSK_SCENE } from '../dusk.ts';
import type { LiveRun } from '../live-run.ts';
import { dollars, fill, inside } from '../sale-draw.ts';
import { menus, mountMenu, stopGame, type MenuParts, type Rect } from './menu-draw.ts';

export const SHELF_SCENE = 'shelf';
const SH = menus.shelf;
const SCREEN = gameData.save.screen;
const BG = 'shelf-bg';
const ORDER: SlotId[] = ['auto', 'slot-1', 'slot-2', 'slot-3'];

export interface ShelfInit {
  from: string;
  /** At home (Dusk): record and play; else play only. */
  home: boolean;
  run: LiveRun | null;
}

export class ShelfScene extends Phaser.Scene {
  private m: MenuParts | null = null;
  private init0: ShelfInit = { from: '', home: false, run: null };
  private tapes: ShelfTape[] = [];
  private selected = 0;
  private status = '';
  private confirm: SlotId | null = null;
  private busy = false;

  constructor() {
    super(SHELF_SCENE);
  }

  init(data: ShelfInit): void {
    this.init0 = data;
    this.selected = data.home ? 1 : 0;
    this.status = '';
    this.confirm = null;
    this.busy = false;
  }

  preload(): void {
    if (!this.textures.exists(BG)) this.load.image(BG, assetUrls.url(`backgrounds/${SCREEN.background}`));
  }

  create(): void {
    this.m = mountMenu(this, () => this.view(), BG);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.textures.exists(BG)) this.textures.remove(BG);
    });
    void this.refresh();
  }

  private async refresh(): Promise<void> {
    this.tapes = await readShelf();
  }

  private view(): ReturnType<Parameters<typeof mountMenu>[1]> {
    return {
      scene: SHELF_SCENE,
      items: ORDER.map((s) => (SH.names as Record<string, string>)[s] ?? s),
      selected: this.selected,
      status: this.status,
      slots: this.tapes.map((t) => ({ slot: t.slot, night: t.label?.night ?? null, cash: t.label?.cash ?? null, damaged: t.damaged !== null, backup: t.backup })),
    };
  }

  update(): void {
    const m = this.m;
    if (!m) return;
    for (const p of m.presses.splice(0)) if (!this.busy) this.press(p);
    this.draw(m);
  }

  private press(p: string): void {
    if (p.startsWith('click:')) {
      const [x, y] = p.slice(6).split(',').map(Number) as [number, number];
      const i = ORDER.findIndex((s) => inside((SCREEN.slots as unknown as Record<string, { tape: Rect }>)[s]?.tape ?? [0, 0, 0, 0], x, y));
      if (i < 0) return;
      if (i !== this.selected) return this.pickSlot(i);
      p = 'enter';
    }
    if (p === 'back') return this.back();
    if (p === 'left' || p === 'right') return this.pickSlot(this.selected ^ 1);
    if (p === 'up' || p === 'down') return this.pickSlot(this.selected ^ 2);
    const slot = ORDER[this.selected];
    if (!slot || !isSlotId(slot)) return;
    if (p === 'record' && this.init0.home) void this.record(slot);
    else if (p === 'enter') void this.play(slot, false);
    else if (p === 'backup') void this.play(slot, true);
  }

  private pickSlot(i: number): void {
    this.selected = i;
    this.confirm = null;
    this.status = '';
  }

  private name(slot: SlotId): string {
    return (SH.names as Record<string, string>)[slot] ?? slot;
  }

  private async record(slot: SlotId): Promise<void> {
    const run = this.init0.run;
    if (!run) return;
    if (slot === 'auto') return void (this.status = SH.autoOnly);
    const taken = this.tapes.find((t) => t.slot === slot)?.label != null;
    if (taken && this.confirm !== slot) {
      this.confirm = slot;
      this.status = fill(SH.overwrite, { name: this.name(slot) });
      return;
    }
    this.busy = true;
    const why = await recordTape(slot, run);
    this.status = why === null ? fill(SH.recorded, { name: this.name(slot) }) : fill(SH.failed, { reason: why.toUpperCase() });
    this.confirm = null;
    await this.refresh();
    this.busy = false;
  }

  private async play(slot: SlotId, backup: boolean): Promise<void> {
    this.busy = true;
    const got = await playTape(slot, backup);
    this.busy = false;
    if ('error' in got) return void (this.status = got.error.toUpperCase());
    stopGame(this, SHELF_SCENE);
    this.scene.stop(this.init0.from);
    this.scene.start(DUSK_SCENE, { run: got.run, loaded: true });
  }

  private back(): void {
    this.scene.stop();
    this.scene.wake(this.init0.from);
  }

  private draw(m: MenuParts): void {
    m.g.clear();
    m.t.begin();
    ORDER.forEach((slot, i) => {
      const r = (SCREEN.slots as unknown as Record<string, { tape: Rect; label: Rect }>)[slot];
      if (!r) return;
      const tape = this.tapes.find((t) => t.slot === slot);
      const [lx, ly, lw] = r.label;
      const ink = tape?.damaged ? m.c('damaged') : m.c('label');
      const paper = slot === 'auto' ? m.c('autoLabel') : m.c('paper');
      m.t.text('text', 2, ink, lx + 8, ly + 6, this.name(slot), 'left', paper);
      if (tape?.damaged) {
        m.t.text('label', 2, ink, lx + 8, ly + 28, SH.damaged, 'left', paper);
        if (tape.backup) m.t.text('label', 1, ink, lx + 8, ly + 44, SH.older, 'left', paper);
      } else if (tape?.label) {
        m.t.text('label', 2, ink, lx + 8, ly + 28, fill(SH.line1, { night: tape.label.night }), 'left', paper);
        m.t.text('label', 2, ink, lx + 8, ly + 42, fill(SH.line2, { cash: dollars((tape.label.cash ?? 0) * 100), time: `${Math.floor(tape.label.playSeconds / 60)} MIN` }), 'left', paper);
      } else m.t.text('label', 2, ink, lx + 8, ly + 28, SH.empty, 'left', paper);
      if (i === this.selected) {
        const [x, y, w, h] = r.tape;
        m.g.fillStyle(m.c('bracket'), 1);
        for (const [cx, cy, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) m.g.fillRect(sx > 0 ? cx : cx - 16, cy, 16, 2).fillRect(cx, sy > 0 ? cy : cy - 16, 2, 16);
      }
    });
    // The shelf's CRT: the picked tape's label, large.
    const pick = this.tapes[this.selected];
    const [sx, sy] = SH.screenText;
    m.t.text('text', 3, m.c('ink'), SH.titleAt[0] ?? 0, SH.titleAt[1] ?? 0, SH.title);
    m.t.text('text', 2, m.c('ink'), sx ?? 0, sy ?? 0, this.name(ORDER[this.selected] ?? 'auto'));
    if (pick?.label) m.t.text('label', 2, m.c('ink'), sx ?? 0, (sy ?? 0) + 30, fill(SH.line1, { night: pick.label.night }));
    if (this.status) m.t.text('label', 2, m.c('accent'), SH.status[0] ?? 0, SH.status[1] ?? 0, this.status.slice(0, 44));
    m.t.text('label', 2, m.c('ink'), SH.keysAt[0] ?? 0, SH.keysAt[1] ?? 0, this.init0.home ? SH.keysHome : SH.keysTitle);
    m.t.end();
  }
}
