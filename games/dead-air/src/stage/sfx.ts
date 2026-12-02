// One-shot and looping sound effects (spec standoff, Req 6.1, 8.4): queued from `audio.json` by key (the shipped .ogg),
// played at `save.settingsDefaults.volume` master x sfx, after the audio unlock like the ambience. Counts plays per key
// for the test hook. Context7 (audio-and-sound skill, 4.2.1): sound.play(key, config) is fire-and-forget; sound.add
// keeps a reference for a loop.
import Phaser from 'phaser';
import { shippedAudioFile, soundOf, type AudioManifest } from 'horror-kit';
import gameData from '../../data/game.json';
import { settings } from '../save/settings.ts';
import { assetUrls } from '../assets/asset-urls.ts';

const played = new Map<string, number>();

/** Plays so far, per key (the test hook reads them). */
export function sfxCounts(): Record<string, number> {
  return Object.fromEntries(played);
}

/** Queues a sound unless it is in the audio cache already. Returns true when it was queued (the caller unloads it). */
export function queueSfx(scene: Phaser.Scene, audio: AudioManifest, key: string): boolean {
  if (scene.cache.audio.exists(key)) return false;
  const sound = soundOf(audio, key);
  scene.load.audio(sound.key, assetUrls.url(`audio/${shippedAudioFile(sound.file)}`));
  return true;
}

export function unloadSfx(scene: Phaser.Scene, keys: readonly string[]): void {
  for (const key of keys) {
    scene.sound.removeByKey(key);
    scene.cache.audio.remove(key);
  }
}

function volume(): number {
  const { master, sfx } = settings().volume;
  return master * sfx;
}

function whenUnlocked(scene: Phaser.Scene, play: () => void): void {
  if (scene.sound.locked) scene.sound.once(Phaser.Sound.Events.UNLOCKED, play);
  else play();
}

/** Plays a one-shot sound once (counted even when the cache misses it, so a missing file shows in the test). */
export function playSfx(scene: Phaser.Scene, key: string): void {
  played.set(key, (played.get(key) ?? 0) + 1);
  if (!scene.cache.audio.exists(key)) {
    console.error(`NIGHT STRINGER: sound "${key}" is not loaded`);
    return;
  }
  whenUnlocked(scene, () => scene.sound.play(key, { volume: volume() }));
}

/** Starts a looping sound; the caller destroys it. */
export function loopSfx(scene: Phaser.Scene, key: string): Phaser.Sound.BaseSound | null {
  played.set(key, (played.get(key) ?? 0) + 1);
  if (!scene.cache.audio.exists(key)) {
    console.error(`NIGHT STRINGER: sound "${key}" is not loaded`);
    return null;
  }
  const loop = scene.sound.add(key, { loop: true, volume: volume() });
  whenUnlocked(scene, () => loop.play());
  return loop;
}
