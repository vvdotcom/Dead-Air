// The audio manifest (a game's audio.json): one entry per sound key. Sources are WAV; the shipped copy is the OGG next to it.
import { isObject, ManifestError } from './manifest-error.ts';

export interface SoundSpec {
  key: string;
  file: string;
  loop: boolean;
  seconds: number;
}

export interface AudioManifest {
  readonly file: string;
  readonly sounds: ReadonlyMap<string, SoundSpec>;
}

export function parseAudioManifest(json: unknown, file = 'audio.json'): AudioManifest {
  if (!isObject(json)) throw new ManifestError(file, '/', 'expected an object');
  const raw = json['sounds'];
  if (!Array.isArray(raw)) throw new ManifestError(file, '/sounds', 'expected an array');
  const sounds = new Map<string, SoundSpec>();
  raw.forEach((s: unknown, i) => {
    const at = `/sounds/${i}`;
    if (!isObject(s)) throw new ManifestError(file, at, 'expected an object');
    const key = s['key'];
    const path = s['file'];
    const loop = s['loop'];
    const seconds = s['seconds'];
    if (typeof key !== 'string' || key.length === 0) throw new ManifestError(file, `${at}/key`, 'expected a key');
    if (typeof path !== 'string' || path.length === 0) throw new ManifestError(file, `${at}/file`, 'expected a file path');
    if (typeof loop !== 'boolean') throw new ManifestError(file, `${at}/loop`, 'expected true or false');
    if (typeof seconds !== 'number' || !(seconds > 0)) throw new ManifestError(file, `${at}/seconds`, 'expected a number above 0');
    if (sounds.has(key)) throw new ManifestError(file, `${at}/key`, `duplicate sound "${key}"`);
    sounds.set(key, { key, file: path, loop, seconds });
  });
  return { file, sounds };
}

export function soundOf(m: AudioManifest, key: string): SoundSpec {
  const s = m.sounds.get(key);
  if (!s) throw new ManifestError(m.file, '/sounds', `unknown sound "${key}"`);
  return s;
}

/** 'ambience/wind.wav' → 'ambience/wind.ogg'. */
export function shippedAudioFile(file: string): string {
  if (!/\.wav$/i.test(file)) throw new Error(`expected a .wav source, got "${file}"`);
  return file.replace(/\.wav$/i, '.ogg');
}
