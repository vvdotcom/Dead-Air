// The horror's portrait in the fight (spec combat B.1, B.6): the layered parts of assets/combat/<portrait>/parts.json
// drawn at the band's place and scale. The scale always fits the whole body in the picture (the human, 10 Nov 2026: a
// boss cut off by the frame looks like a bug): portraitScale. A part at half HP or less shows its wound; a destroyed part shows its stump and
// its severed piece lies on the ground behind the body (black goo, never red); legs gone drop the body by
// `dropWhenGone`. Part rects (scaled) are where the aim brackets go.
import Phaser from 'phaser';
import type { OpenFight } from 'horror-kit';
import gameData from '../../data/game.json';
import { assetUrls } from '../assets/asset-urls.ts';
import { portraitScale } from './fight-fit.ts';

const view = gameData.fightView;

export interface PartsFile {
  entity: string;
  canvas: [number, number];
  order: string[];
  parts: {
    id: string;
    image: string;
    rect: [number, number, number, number];
    wound?: string;
    stump?: string;
    severed?: { image: string; size: [number, number]; at: [number, number] };
    dropWhenGone?: number;
  }[];
}

const partsKey = (portrait: string): string => `combat-${portrait}-parts`;
const imgKey = (portrait: string, file: string): string => `combat-${portrait}-${file.replace(/\.png$/, '')}`;

/** A part's texture key and its rect on the canvas (the turn strip shows the head), or null. */
export function partTexture(scene: Phaser.Scene, portrait: string, partId: string): { key: string; rect: [number, number, number, number] } | null {
  const p = portraitFile(scene, portrait);
  const part = p?.parts.find((q) => q.id === partId);
  if (!part || !scene.textures.exists(imgKey(portrait, part.image))) return null;
  return { key: imgKey(portrait, part.image), rect: part.rect };
}

/** Queues parts.json (the images follow in a second load once it is read). */
export function preloadPortrait(scene: Phaser.Scene, portrait: string): void {
  if (!scene.cache.json.exists(partsKey(portrait))) scene.load.json(partsKey(portrait), assetUrls.url(`combat/${portrait}/parts.json`));
}

/** Every image file of the portrait. */
function files(p: PartsFile): string[] {
  const out = new Set<string>();
  for (const part of p.parts) {
    out.add(part.image);
    if (part.wound) out.add(part.wound);
    if (part.stump) out.add(part.stump);
    if (part.severed) out.add(part.severed.image);
  }
  return [...out];
}

export function portraitFile(scene: Phaser.Scene, portrait: string): PartsFile | null {
  return (scene.cache.json.get(partsKey(portrait)) as PartsFile | undefined) ?? null;
}

/** Loads the portrait's images (call after parts.json is in the cache); `done` runs when they are in. */
export function loadPortraitImages(scene: Phaser.Scene, portrait: string, done: () => void): void {
  const p = portraitFile(scene, portrait);
  if (!p) return done();
  let queued = 0;
  for (const f of files(p)) {
    if (scene.textures.exists(imgKey(portrait, f))) continue;
    scene.load.image(imgKey(portrait, f), assetUrls.url(`combat/${portrait}/${f}`));
    queued++;
  }
  if (queued === 0) return done();
  scene.load.once('complete', done);
  scene.load.start();
}

export function unloadPortrait(scene: Phaser.Scene, portrait: string): void {
  const p = portraitFile(scene, portrait);
  if (p) for (const f of files(p)) if (scene.textures.exists(imgKey(portrait, f))) scene.textures.remove(imgKey(portrait, f));
  scene.cache.json.remove(partsKey(portrait));
}

export class FightPortrait {
  private readonly scene: Phaser.Scene;
  private readonly layer: Phaser.GameObjects.Layer;
  private readonly p: PartsFile;
  private readonly portrait: string;
  private readonly body: Phaser.GameObjects.Image[] = [];
  private readonly severed: Phaser.GameObjects.Image[] = [];
  private origin: [number, number] = [0, 0];
  private scale = 1;

  constructor(scene: Phaser.Scene, layer: Phaser.GameObjects.Layer, portrait: string, p: PartsFile) {
    this.scene = scene;
    this.layer = layer;
    this.p = p;
    this.portrait = portrait;
  }

  private img(list: Phaser.GameObjects.Image[], n: number): Phaser.GameObjects.Image {
    let i = list[n];
    if (!i) {
      i = this.scene.add.image(0, 0, '__DEFAULT');
      list[n] = i;
      this.layer.add(i);
    }
    return i;
  }

  /** Draws the fight's state: placement by band, layers by HP. */
  /** The colour a struck part flashes (the scene passes the theme's lightest; no colour literals here). */
  flashColour = 0;

  /** `gone` 0..1: the horror is beaten (torso destroyed, exorcised or taped): it sinks and fades out of the picture. */
  draw(f: OpenFight, nudge: readonly [number, number] = [0, 0], flash: string | null = null, gone = 0): void {
    const band = Math.max(0, Math.min(3, f.band));
    const scale = portraitScale(this.p.canvas[1], band, view.portrait, (this.p as { size?: number }).size ?? 1);
    const legs = this.p.parts.find((q) => q.id === 'legs');
    const drop = legs?.dropWhenGone && (f.parts['legs']?.hp ?? 1) <= 0 ? legs.dropWhenGone : 0;
    const ox = (view.portrait.x[band] ?? 400) + nudge[0];
    const sink = Math.round(gone * gone * 60 * scale);
    const alpha = Math.max(0, 1 - gone);
    const oy = (view.portrait.y[band] ?? 480) + drop * scale + nudge[1] + sink;
    this.origin = [ox, oy];
    this.scale = scale;
    let s = 0;
    // Severed pieces first: on the ground behind the body.
    for (const part of this.p.parts) {
      if (!part.severed || (f.parts[part.id]?.hp ?? 1) > 0) continue;
      const i = this.img(this.severed, s++);
      i.setTexture(imgKey(this.portrait, part.severed.image)).setOrigin(0.5, 1).setScale(scale);
      i.setPosition(Math.round(ox + part.severed.at[0] * scale * 0.5), Math.round((view.portrait.y[band] ?? 480) + part.severed.at[1] * scale * 0.5));
      i.setAlpha(alpha).setVisible(alpha > 0);
    }
    for (let n = s; n < this.severed.length; n++) this.severed[n]?.setVisible(false);
    let b = 0;
    for (const id of this.p.order) {
      const part = this.p.parts.find((q) => q.id === id);
      const hp = f.parts[id];
      if (!part || !hp) continue;
      const files = hp.hp <= 0 ? (part.stump ? [part.stump] : []) : hp.hp * 2 <= hp.max && part.wound ? [part.image, part.wound] : [part.image];
      for (const file of files) {
        const i = this.img(this.body, b++);
        i.setTexture(imgKey(this.portrait, file)).setOrigin(0.5, 1).setScale(scale).setPosition(Math.round(ox), Math.round(oy)).setAlpha(alpha).setVisible(alpha > 0);
        // A hit: the struck part flashes (a solid fill; the camcorder filter maps it to the palette's lightest step).
        if (flash === id) i.setTint(this.flashColour).setTintMode(Phaser.TintModes.FILL);
        else i.clearTint().setTintMode(Phaser.TintModes.MULTIPLY);
      }
    }
    for (let n = b; n < this.body.length; n++) this.body[n]?.setVisible(false);
    // Severed pieces under the body layers.
    for (const i of this.severed) this.layer.sendToBack(i);
  }

  /** The part's rect on screen (for the aim brackets), or null. */
  partRect(id: string): [number, number, number, number] | null {
    const part = this.p.parts.find((q) => q.id === id);
    if (!part) return null;
    const [cw, ch] = this.p.canvas;
    const [x, y, w, h] = part.rect;
    const s = this.scale;
    const left = this.origin[0] - (cw * s) / 2;
    const top = this.origin[1] - ch * s;
    return [Math.round(left + x * s), Math.round(top + y * s), Math.round(w * s), Math.round(h * s)];
  }

  destroy(): void {
    for (const i of [...this.body, ...this.severed]) i.destroy();
  }
}
