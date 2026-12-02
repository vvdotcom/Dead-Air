// Registers the animations of one loaded sheet, exactly as anims.json lists them (frames, frameRate, repeat).
import type Phaser from 'phaser';
import { animsForSheet, type SpriteManifest } from 'horror-kit';

export function registerAnims(scene: Phaser.Scene, manifest: SpriteManifest, sheetKey: string): string[] {
  const added: string[] = [];
  for (const a of animsForSheet(manifest, sheetKey)) {
    if (scene.anims.exists(a.key)) continue;
    const created = scene.anims.create({
      key: a.key,
      frames: scene.anims.generateFrameNumbers(a.sheet, { frames: [...a.frames] }),
      frameRate: a.frameRate,
      repeat: a.repeat,
    });
    if (created === false) throw new Error(`animation "${a.key}" could not be created`);
    added.push(a.key);
  }
  return added;
}
