// House power in the Area scene (spec farmhouse-v2 Req 4, 5, 6): reads the run's panel and lit rooms after every
// change and shows them: the room light pools (through AreaCamera), the lit-room hum under the ambience, the fuse and
// cord sounds, the captions (no power, the lights die), and the panel's prompt (BREAKER once the fuse is in). The rules
// are the kit's; this file only sends `throwBreaker` and reacts.
import type Phaser from 'phaser';
import { areaPower, type AreaPower, type Hotspot } from 'horror-kit';
import { loopSfx, playSfx } from '../stage/sfx.ts';
import type { AreaCamera } from './area-camera.ts';
import type { AreaParts } from './area.ts';

export class AreaPowerView {
  private readonly scene: Phaser.Scene;
  private readonly parts: AreaParts;
  private readonly camera: AreaCamera;
  readonly power: AreaPower | null;
  private readonly sfx: Record<string, string>;
  private last = '';
  private lastLit = 0;
  private lastFuse = false;
  private hum: Phaser.Sound.BaseSound | null = null;
  private readonly removers: (() => void)[] = [];

  constructor(scene: Phaser.Scene, parts: AreaParts, camera: AreaCamera) {
    this.scene = scene;
    this.parts = parts;
    this.camera = camera;
    this.power = areaPower(parts.setup.area);
    this.sfx = parts.setup.area.sfx ?? {};
    this.removers.push(parts.run.onChange(() => this.sync()));
    this.sync();
  }

  /** The panel's prompt word while the breaker is the next step, else null. */
  promptLabel(id: string): string | null {
    const p = this.parts.run.state().explore.power;
    if (!this.power || id !== this.power.panel || !p.fuseFixed || p.breakerOn) return null;
    return this.parts.setup.explore.labels['breaker'] ?? null;
  }

  /** E on a hotspot: the panel throws the breaker when that is its next step. True when handled here. */
  use(h: Hotspot): boolean {
    if (this.promptLabel(h.id) === null) return false;
    const { run, player } = this.parts;
    run.send({ type: 'throwBreaker', at: { ...player.pose } });
    return true;
  }

  /** A switch was used (accepted or not): its sound, or the refusal caption. */
  switched(h: Hotspot, accepted: boolean): void {
    const { hud, setup } = this.parts;
    if (!accepted) {
      hud.showCaption(setup.explore.labels['noPower'] ?? '', h.bounds[0] + h.bounds[2] / 2, h.bounds[1]);
      return;
    }
    const sound = (setup.area.interactables ?? []).find((it) => it.id === h.id)?.['sfx'];
    if (typeof sound === 'string') playSfx(this.scene, sound);
  }

  litRooms(): readonly string[] {
    return this.parts.run.state().explore.power.lit;
  }

  destroy(): void {
    for (const r of this.removers) r();
    this.removers.length = 0;
    this.hum?.destroy();
    this.hum = null;
  }

  private sync(): void {
    if (!this.power) return;
    const s = this.parts.run.state();
    const p = s.explore.power;
    const key = `${p.fuseFixed}|${p.breakerOn}|${p.lit.join(',')}|${s.meters.power <= 0}`;
    if (key === this.last) return;
    this.last = key;
    if (p.fuseFixed && !this.lastFuse && this.sfx['fuseIn']) playSfx(this.scene, this.sfx['fuseIn']);
    this.lastFuse = p.fuseFixed;
    // The lights died (power 0): one caption over the player.
    if (this.lastLit > 0 && p.lit.length === 0 && s.meters.power <= 0) {
      const { hud, setup, player } = this.parts;
      const head = (setup.map.rooms.get(player.pose.room)?.floor ?? 0) + (setup.player.figure[1] ?? 0);
      hud.showCaption(setup.explore.labels['lightsDie'] ?? '', player.pose.x, head);
    }
    this.lastLit = p.lit.length;
    const humKey = this.sfx['litRoomsLayer'];
    if (p.lit.length > 0 && !this.hum && humKey) this.hum = loopSfx(this.scene, humKey);
    if (p.lit.length === 0 && this.hum) {
      this.hum.destroy();
      this.hum = null;
    }
    this.camera.screenChanged();
    this.parts.events.emit({ type: 'powerChanged', fuseFixed: p.fuseFixed, breakerOn: p.breakerOn, lit: [...p.lit], power: s.meters.power });
  }

  /** The hum is playing (for the hook). */
  humming(): boolean {
    return this.hum !== null;
  }
}
