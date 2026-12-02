import { describe, expect, it } from 'vitest';
import { fixtureData } from '../__fixtures__/kit-data.ts';
import { areaMapOf } from '../explore/area-map.ts';
import { colourTable } from './ramps.ts';
import { remapIndex } from './camcorder-ref.ts';
import type { LightPool } from './light.ts';
import { LIT_ONLY_FLOATS, litOnlyIndex, litOnlyPatches, packLitOnly, revealed, type LitOnlyPatch } from './lit-only.ts';
import { parseTheme } from './palette.ts';

const cone = (x: number, y: number, angleDeg: number, clip?: number[]): LightPool => ({ ramp: 'LIGHT', strip: 0, cone: { x, y, angleDeg, halfAngleDeg: 10, length: 100 }, ...(clip ? { clip } : {}) });
const patch: LitOnlyPatch = { rect: [100, 200, 50, 4], colours: [12, 11], hidden: 0, lit: false, cone: true };

describe('revealed', () => {
  it('a rect or circle pool reveals what it hits, with its strip', () => {
    const rect: LightPool = { ramp: 'LIGHT', strip: 2, rect: [90, 190, 40, 40] };
    expect(revealed([rect], 110, 201, false)).toBe(true);
    expect(revealed([rect], 140, 201, false)).toBe(false);
    // In the strip only the even (x + y) pixels.
    expect(revealed([rect], 90, 200, false)).toBe(true);
    expect(revealed([rect], 90, 201, false)).toBe(false);
    expect(revealed([{ ramp: 'LIGHT', circle: [120, 200, 10] }], 121, 201, false)).toBe(true);
  });

  it('a cone reveals by x from its apex to its length, either way, inside its clip x range, for patches it may reveal', () => {
    expect(revealed([cone(50, 100, 0)], 120, 300, true)).toBe(true);
    expect(revealed([cone(50, 100, 0)], 120, 300, false)).toBe(false);
    expect(revealed([cone(50, 100, 0)], 151, 300, true)).toBe(false);
    expect(revealed([cone(50, 100, 0)], 40, 300, true)).toBe(false);
    expect(revealed([cone(200, 100, 180)], 120, 300, true)).toBe(true);
    expect(revealed([cone(200, 100, 180)], 210, 300, true)).toBe(false);
    // The clip's y doesn't matter (the floor line is on the room's lower edge); its x does.
    expect(revealed([cone(50, 100, 0, [0, 0, 640, 250])], 120, 300, true)).toBe(true);
    expect(revealed([cone(50, 100, 0, [0, 0, 100, 250])], 120, 300, true)).toBe(false);
    expect(revealed([], 0, 0, true)).toBe(false);
  });
});

describe('litOnlyIndex', () => {
  it('hides a patch colour in the dark, shows it in light or in a lit room, leaves other colours and places alone', () => {
    expect(litOnlyIndex(12, 110, 201, [patch], [])).toBe(0);
    expect(litOnlyIndex(11, 149, 203, [patch], [])).toBe(0);
    expect(litOnlyIndex(12, 110, 201, [patch], [cone(60, 120, 0)])).toBe(12);
    expect(litOnlyIndex(12, 110, 201, [{ ...patch, lit: true }], [])).toBe(12);
    expect(litOnlyIndex(12, 110, 201, [{ ...patch, cone: false }], [cone(60, 120, 0)])).toBe(0);
    expect(litOnlyIndex(5, 110, 201, [patch], [])).toBe(5);
    expect(litOnlyIndex(12, 150, 201, [patch], [])).toBe(12);
    expect(litOnlyIndex(12, 110, 204, [patch], [])).toBe(12);
  });

  it('is applied by remapIndex in live view only, before the pools', () => {
    const theme = parseTheme(
      {
        name: 't',
        palette: Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`C${i}`, `#${(i * 16).toString(16).padStart(2, '0')}0000`])),
        ramps: Object.fromEntries([
          ['mono', ['C0', 'C1']],
          ...['live', 'LIGHT', 'DARK', 'HEAD', 'SODIUM', 'RED'].map((id) => [id, Object.fromEntries(Array.from({ length: 16 }, (_, i) => [`C${i}`, id === 'live' ? (i === 0 ? 'C0' : 'C1') : `C${i}`]))]),
        ]),
      },
      't',
    );
    const table = colourTable(theme);
    const opts = { view: 'tape' as const, scanlinePeriod: 1000, scrollX: 0, scrollY: 0, litOnly: [patch] };
    expect(remapIndex(12, 110, 201, table, [], opts)).toBe(12);
    expect(remapIndex(12, 110, 201, table, [], { ...opts, view: 'live' })).toBe(0);
  });
});

describe('packLitOnly', () => {
  it('packs rect, up to 4 colours (-1 unused), the hidden index and the flags, up to max', () => {
    const out = new Float32Array(2 * LIT_ONLY_FLOATS);
    expect(packLitOnly([patch, { ...patch, lit: true }, patch], 2, out)).toBe(2);
    expect([...out.slice(0, LIT_ONLY_FLOATS)]).toEqual([100, 200, 50, 4, 12, 11, -1, -1, 0, 0, 1, 0]);
    expect(out[LIT_ONLY_FLOATS + 9]).toBe(1);
  });
});

describe('litOnlyPatches', () => {
  it('takes the patches of the rooms on a screen, with palette keys as indices and the lit and cone flags', () => {
    const d = fixtureData();
    const mill = d.area.areas[0]!;
    mill.litOnly = [
      { room: 'yard', rect: [10, 230, 50, 4], colours: ['R1', 'R2'], hidden: 'K' },
      { room: 'shed', rect: [320, 230, 50, 4], colours: ['R1'], hidden: 'K' },
      { room: 'loft', rect: [10, 330, 50, 4], colours: ['R1'], hidden: 'K' },
      { room: 'yard', rect: [10, 230, 50, 4], colours: ['XX'], hidden: 'K' },
    ];
    const keys = ['K', 'D1', 'R1', 'R2'];
    const map = areaMapOf(mill, d);
    expect(litOnlyPatches(mill, map, 'main', keys, 'yard', ['shed'])).toEqual([
      { rect: [10, 230, 50, 4], colours: [2, 3], hidden: 0, lit: false, cone: true },
      { rect: [320, 230, 50, 4], colours: [2], hidden: 0, lit: true, cone: false },
    ]);
    expect(litOnlyPatches(mill, map, 'loft', keys, 'loft', [])).toHaveLength(1);
    expect(litOnlyPatches(d.area.areas[1]!, map, 'main', keys, 'yard', [])).toEqual([]);
  });
});
