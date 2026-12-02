// The parsed asset manifests, set once by Boot and read by later scenes.
import type { AudioManifest, SpriteManifest } from 'horror-kit';

export interface Manifests {
  sprites: SpriteManifest;
  audio: AudioManifest;
}

let current: Manifests | null = null;

export function setManifests(m: Manifests): void {
  current = m;
}

export function getManifests(): Manifests {
  if (!current) throw new Error('manifests not loaded: Boot has not run');
  return current;
}
