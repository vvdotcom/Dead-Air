import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { recordingCost, recordLimitSeconds, tapeConfig } from './config.ts';
import { nightDate, parseStampDate, stampText } from './stamp.ts';

const game = fixtureData().game;
const cfg = tapeConfig(game);

describe('tapeConfig and recording cost', () => {
  it('reads the numbers from the game config', () => {
    expect(cfg).toMatchObject({
      samplesPerSecond: 10,
      gameSecondsPerRealSecond: 4,
      batteryPerRealSecond: 0.5,
      noisePerRealSecond: 2,
      exposurePerEntityMinute: 1,
      clockStart: '23:00',
    });
  });

  it('charges battery and noise per real second and tape per game minute (Req 2.2)', () => {
    // 4 game seconds = 1 real second = 1 time step.
    expect(recordingCost(cfg, 4)).toEqual({ battery: 0.5, tapeMinutes: tidy4(4 / 60), noise: 2 });
    expect(recordingCost(cfg, 600)).toEqual({ battery: 75, tapeMinutes: 10, noise: 300 });
    expect(recordingCost(cfg, 0)).toEqual({ battery: 0, tapeMinutes: 0, noise: 0 });
  });

  it('limits recording by the battery or the tape, whichever runs out first', () => {
    expect(recordLimitSeconds(cfg, 100, 30)).toBe(800); // 100 / 0.5 real seconds * 4
    expect(recordLimitSeconds(cfg, 100, 1)).toBe(60);
    expect(recordLimitSeconds(cfg, 0, 30)).toBe(0);
    expect(recordLimitSeconds({ ...cfg, batteryPerRealSecond: 0 }, 0, 2)).toBe(120);
  });
});

function tidy4(n: number): number {
  return Math.round(n * 1e9) / 1e9;
}

describe('date stamp', () => {
  it('parses the start date', () => {
    expect(parseStampDate('DEC.31 1990')).toEqual({ year: 1990, month: 11, day: 31 });
    expect(() => parseStampDate('XYZ.01 1990')).toThrow(RangeError);
  });

  it('prints the night date and the game clock', () => {
    expect(stampText(cfg, 1, 0, false)).toBe('DEC.31 1990 / 11:00 PM');
    expect(stampText(cfg, 1, 59.9, false)).toBe('DEC.31 1990 / 11:00 PM');
    expect(stampText(cfg, 1, 60, false)).toBe('DEC.31 1990 / 11:01 PM');
  });

  it('keeps the night date after midnight (design D4)', () => {
    expect(stampText(cfg, 1, 3600 + 14 * 60, false)).toBe('DEC.31 1990 / 12:14 AM');
    expect(stampText(cfg, 1, 3 * 3600 + 14 * 60, false)).toBe('DEC.31 1990 / 2:14 AM');
  });

  it('moves the date one day per night, across a year end', () => {
    expect(nightDate(cfg, 2)).toEqual({ year: 1991, month: 0, day: 1 });
    expect(stampText(cfg, 2, 0, false)).toBe('JAN.01 1991 / 11:00 PM');
  });

  it('prints the glitch year when told to (Req 5.2)', () => {
    expect(stampText(cfg, 1, 0, true)).toBe('DEC.31 1900 / 11:00 PM');
  });

  it('prints 12 for noon and supports hh', () => {
    expect(stampText(cfg, 1, 13 * 3600, false)).toBe('DEC.31 1990 / 12:00 PM');
    const custom = { ...cfg, stamp: { ...cfg.stamp, format: 'DD MMM YYYY hh:mm' } };
    expect(stampText(custom, 1, 3 * 3600 + 5 * 60, false)).toBe('31 DEC 1990 02:05');
  });
});
