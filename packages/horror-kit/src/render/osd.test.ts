import { describe, expect, it } from 'vitest';
import type { OsdConfig } from '../data/types.ts';
import { blinkOn, buildOsd, newOsdModel, splitStamp, tapeCounter, type OsdInput } from './osd.ts';

const text = { at: [0, 0] as const, font: 'label' as const, scale: 2 };
const cfg: OsdConfig = {
  fonts: { label: 'small', text: 'big' },
  colours: { line: 'C1', dim: 'T2', empty: 'D4', danger: 'R2', dangerHi: 'R3', outline: 'K' },
  brackets: { inset: 10, arm: 20, thickness: 2 },
  rec: { dot: [5, 5], dotRadius: 4, coreRadius: 1, text },
  battery: { rect: [0, 0, 24, 10], nub: [2, 4], inset: 2, lowFraction: 0.25, blinkSeconds: 0.5 },
  tapeLeft: text,
  counter: text,
  viewLabel: text,
  nerve: { at: [0, 0], cell: [4, 8], gap: 2, border: 1 },
  signal: { at: [0, 0], bars: 4, barWidth: 5, barStep: 4, gap: 2, labelGap: 6, font: 'label', scale: 2 },
  stamp: { at: [0, 0], font: 'text', scale: 3, lineGap: 4, outline: 1, separator: ' / ' },
  footer: text,
  tapeTop: { play: [0, 0], playSize: 10, text, speed: text, counter: text },
  labels: { rec: 'REC', live: 'LIVE', liveFooter: 'VF', play: 'PLAY', speed: 'SP', tapeFooter: 'TAPE', min: 'MIN', bars: 'BARS', noService: 'NO SVC' },
};

function input(over: Partial<OsdInput> = {}): OsdInput {
  return {
    view: 'live',
    recording: false,
    battery: 100,
    batteryMax: 100,
    tapeLeft: 30,
    cassetteMinutes: 30,
    nerve: 10,
    nerveMax: 10,
    bars: 3,
    stamp: 'NOV.01 1990 / 2:14 AM',
    stampGlitched: false,
    glitchYear: '1950',
    ...over,
  };
}

describe('tapeCounter and splitStamp', () => {
  it('formats h:mm:ss of cassette time used', () => {
    expect(tapeCounter(134)).toBe('0:02:14');
    expect(tapeCounter(3600 + 61)).toBe('1:01:01');
    expect(tapeCounter(-3)).toBe('0:00:00');
    expect(tapeCounter(3.9999999)).toBe('0:00:04');
  });

  it('splits date and time on the separator', () => {
    expect(splitStamp('NOV.01 1990 / 2:14 AM', ' / ')).toEqual(['NOV.01 1990', '2:14 AM']);
    expect(splitStamp('NO SEPARATOR', ' / ')).toEqual(['NO SEPARATOR', '']);
  });
});

describe('buildOsd', () => {
  it('builds every widget from the numbers', () => {
    const m = newOsdModel();
    expect(buildOsd(input({ battery: 50, tapeLeft: 14.5, nerve: 6.5, recording: true }), cfg, m)).toBe(true);
    expect(m).toMatchObject({
      view: 'live',
      rec: true,
      counter: '0:15:30',
      tapeText: '14 MIN',
      batteryPx: 10,
      batteryLow: false,
      nerveCells: 6,
      nerveMax: 10,
      bars: 3,
      barsMax: 4,
      signalText: '3 BARS',
      noService: false,
      stampDate: 'NOV.01 1990',
      stampTime: '2:14 AM',
      yearAt: -1,
    });
  });

  it('floors the battery fill and flags a low battery below the fraction', () => {
    const m = newOsdModel();
    buildOsd(input({ battery: 24.9 }), cfg, m);
    expect(m.batteryPx).toBe(4);
    expect(m.batteryLow).toBe(true);
    buildOsd(input({ battery: 25 }), cfg, m);
    expect(m.batteryLow).toBe(false);
  });

  it('shows NO SVC at 0 bars and clamps bars to the OSD maximum', () => {
    const m = newOsdModel();
    buildOsd(input({ bars: 0 }), cfg, m);
    expect(m).toMatchObject({ noService: true, signalText: 'NO SVC', bars: 0 });
    buildOsd(input({ bars: 9 }), cfg, m);
    expect(m).toMatchObject({ noService: false, bars: 4, signalText: '4 BARS' });
  });

  it('marks where the glitch year is', () => {
    const m = newOsdModel();
    buildOsd(input({ stamp: 'NOV.01 1950 / 2:14 AM', stampGlitched: true }), cfg, m);
    expect(m.yearAt).toBe(7);
  });

  it('reports no change when nothing changed', () => {
    const m = newOsdModel();
    buildOsd(input(), cfg, m);
    expect(buildOsd(input(), cfg, m)).toBe(false);
    expect(buildOsd(input({ view: 'tape' }), cfg, m)).toBe(true);
  });
});

describe('blinkOn', () => {
  it('is on for the first half period, then off', () => {
    expect(blinkOn(0, 0.5)).toBe(true);
    expect(blinkOn(0.49, 0.5)).toBe(true);
    expect(blinkOn(0.5, 0.5)).toBe(false);
    expect(blinkOn(1.0, 0.5)).toBe(true);
  });
});
