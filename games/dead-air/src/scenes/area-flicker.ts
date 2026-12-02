// Dying lights in the tower (the human, 11 Nov 2026: "a dark horror atmosphere: dark rooms, flashing lights, blood
// splatter"). In a room of `towerView.flicker.rooms` the lights cut out for a moment now and then: a dark sheet over
// the world (under the OSD), as dark as the room's strength. Never with reduce flashing on. Seeded per room, so the
// same room flickers the same way (no Math.random).
import type Phaser from 'phaser';
import { themeColour, type Theme } from 'horror-kit';
import { settings } from '../save/settings.ts';
import { TOWER } from './tower.ts';

const F = TOWER.flicker;
const ROOMS = F.rooms as Record<string, number>;

export class AreaFlicker {
  private readonly sheet: Phaser.GameObjects.Rectangle;
  private room = '';
  private strength = 0;
  private timer = 0;
  private dark = false;
  private seed = 1;

  constructor(scene: Phaser.Scene, world: Phaser.GameObjects.Layer, theme: Theme) {
    this.sheet = scene.add.rectangle(0, 0, 1280, 720, themeColour(theme, F.colour), 1).setOrigin(0, 0).setAlpha(0);
    world.add(this.sheet);
  }

  private rand(): number {
    // mulberry32
    let t = (this.seed = (this.seed + 0x6d2b79f5) | 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  private span([a, b]: number[]): number {
    return (a ?? 0) + this.rand() * ((b ?? 0) - (a ?? 0));
  }

  /** Once per frame with the room the player is in. True while the lights are out. */
  step(dt: number, room: string, forced = false, quiet = false): boolean {
    if (room !== this.room) {
      this.room = room;
      this.strength = ROOMS[room] ?? 0;
      this.seed = [...room].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7);
      this.dark = false;
      this.timer = this.span(F.onSeconds);
    }
    if (this.strength <= 0 || quiet || settings().reduceFlashing) {
      this.sheet.setAlpha(0);
      return false;
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      this.dark = !this.dark;
      this.timer = this.span(this.dark ? F.offSeconds : F.onSeconds);
    }
    // A scripted scare (area-roamers) puts the lights right out.
    this.sheet.setAlpha(forced ? 0.92 : this.dark ? this.strength : 0);
    return this.dark || forced;
  }

  /** Keeps the sheet on top of the world (sprites added later would cover it). */
  raise(world: Phaser.GameObjects.Layer): void {
    world.bringToTop(this.sheet);
  }

  destroy(): void {
    this.sheet.destroy();
  }
}
