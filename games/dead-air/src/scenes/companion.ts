// Freed hosts in the party (the human, 11 Nov 2026): once Della is freed from the Hitchhiker (a capture, kit
// state.recruited) she is seen at home (the motel at dawn) and by the van (the gas-station stop on every drive out),
// breathing and blinking; she never walks with you. Places, sheets and scale are game.json `companions`.
import type Phaser from 'phaser';
import { sheetOf, type RunState } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { getManifests } from '../assets/manifests.ts';
import { registerAnims } from '../assets/register-anims.ts';

export type CompanionPlace = 'motel' | 'van';

interface Place {
  sheet?: string;
  anim?: string;
  x: number;
  y: number;
  scale: number;
  front: number[] | null;
}

interface CompanionData {
  sheet: string;
  anim: string;
  motel: Place;
  van: Place;
}

const all = (gameData as unknown as { companions?: Record<string, CompanionData | string> }).companions ?? {};

/** The companions in the party now: recruited and not left (each with its data). */
export function companionsWith(state: RunState): { id: string; data: CompanionData }[] {
  const out: { id: string; data: CompanionData }[] = [];
  for (const id of state.recruited ?? []) {
    const data = all[id];
    if (typeof data !== 'object' || state.ridersLeft.includes(id)) continue;
    out.push({ id, data });
  }
  return out;
}

const sheetFor = (c: CompanionData, where: CompanionPlace): string => c[where].sheet ?? c.sheet;
const animFor = (c: CompanionData, where: CompanionPlace): string => c[where].anim ?? c.anim;

/** Queues the sheets of the party's companions for a place (call from preload). Returns the texture keys queued. */
export function preloadCompanions(scene: Phaser.Scene, state: RunState | null, where: CompanionPlace): string[] {
  if (!state) return [];
  const queued: string[] = [];
  for (const { data } of companionsWith(state)) {
    const key = sheetFor(data, where);
    if (scene.textures.exists(key)) continue;
    const s = sheetOf(getManifests().sprites, key);
    scene.load.spritesheet(s.key, assetUrls.url(`sprites/sheets/${s.image}`), { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
    queued.push(s.key);
  }
  return queued;
}

/**
 * The party at a place: one idle sprite per companion, and the background rect drawn back over her (`front`: the bed),
 * so she stands behind what is in front of her. `background` is the texture key of the place's background.
 */
export class Companions {
  private readonly objects: Phaser.GameObjects.GameObject[] = [];

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer | null, state: RunState, where: CompanionPlace, background: string | null) {
    for (const { data } of companionsWith(state)) {
      const key = sheetFor(data, where);
      if (!scene.textures.exists(key)) continue;
      registerAnims(scene, getManifests().sprites, key);
      const p = data[where];
      const s = scene.add.sprite(p.x, p.y, key, 0).setOrigin(0.5, 1).setScale(p.scale);
      s.play(animFor(data, where));
      this.objects.push(s);
      layer?.add(s);
      const f = p.front;
      if (f && background && scene.textures.exists(background)) {
        const [fx, fy, fw, fh] = f as [number, number, number, number];
        const cover = scene.add.image(0, 0, background).setOrigin(0, 0).setCrop(fx, fy, fw, fh);
        this.objects.push(cover);
        layer?.add(cover);
      }
    }
  }

  /** How many companions are drawn. */
  get count(): number {
    return this.objects.filter((o) => o.type === 'Sprite').length;
  }

  setVisible(on: boolean): void {
    for (const o of this.objects) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(on);
  }

  destroy(): void {
    for (const o of this.objects) o.destroy();
    this.objects.length = 0;
  }
}
