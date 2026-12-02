import { describe, expect, it } from 'vitest';
import { parseAudioManifest, shippedAudioFile, soundOf } from './audio-manifest.ts';

const fixture = {
  sampleRate: 22050,
  sounds: [
    { key: 'wind', file: 'ambience/wind.wav', loop: true, seconds: 30, description: 'wind' },
    { key: 'click', file: 'sfx/click.wav', loop: false, seconds: 0.05 },
  ],
};

describe('parseAudioManifest', () => {
  it('reads every sound', () => {
    const m = parseAudioManifest(fixture);
    expect(soundOf(m, 'wind')).toEqual({ key: 'wind', file: 'ambience/wind.wav', loop: true, seconds: 30 });
    expect([...m.sounds.keys()]).toEqual(['wind', 'click']);
  });

  it('names the file and path of a shape error', () => {
    expect(() => parseAudioManifest({ sounds: {} }, 'audio/audio.json')).toThrow('audio/audio.json /sounds: expected an array');
    expect(() => parseAudioManifest({ sounds: [{ key: 'x', file: 'x.wav', loop: 'yes', seconds: 1 }] })).toThrow('/sounds/0/loop');
    expect(() => parseAudioManifest({ sounds: [{ key: 'x', file: 'x.wav', loop: true, seconds: 0 }] })).toThrow('/sounds/0/seconds');
    expect(() => parseAudioManifest({ sounds: [fixture.sounds[1], fixture.sounds[1]] })).toThrow('duplicate sound "click"');
  });

  it('throws on an unknown key', () => {
    expect(() => soundOf(parseAudioManifest(fixture), 'thunder')).toThrow('unknown sound "thunder"');
  });
});

describe('shippedAudioFile', () => {
  it('swaps .wav for .ogg', () => {
    expect(shippedAudioFile('ambience/wind.wav')).toBe('ambience/wind.ogg');
  });

  it('refuses anything that is not a .wav', () => {
    expect(() => shippedAudioFile('ambience/wind.mp3')).toThrow('expected a .wav source');
  });
});
