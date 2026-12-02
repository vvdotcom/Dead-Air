import { describe, expect, it } from 'vitest';
import { inDitherScope, inPaletteScope, selectPngs } from './lib/asset-scope.ts';
import { checkPalette, failed, formatPaletteReport } from './lib/palette-check.ts';
import { pickFiles } from './lib/read-stdin.ts';

const K = 0x120e0c;
const C1 = 0xe9dcbf;
const palette = new Set([K, C1]);

/** w×h RGBA filled with an opaque colour. */
function image(w: number, h: number, rgb: number): Uint8Array {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    data[i * 4] = (rgb >> 16) & 255;
    data[i * 4 + 1] = (rgb >> 8) & 255;
    data[i * 4 + 2] = rgb & 255;
    data[i * 4 + 3] = 255;
  }
  return data;
}

function set(data: Uint8Array, w: number, x: number, y: number, rgb: number, a = 255): void {
  const i = (y * w + x) * 4;
  data[i] = (rgb >> 16) & 255;
  data[i + 1] = (rgb >> 8) & 255;
  data[i + 2] = rgb & 255;
  data[i + 3] = a;
}

describe('checkPalette', () => {
  it('passes an image made of palette colours', () => {
    const img = image(4, 3, K);
    set(img, 4, 1, 1, C1);
    expect(failed(checkPalette(img, 4, 3, palette))).toBe(false);
  });

  it('fails one off-palette pixel with its colour and coordinate', () => {
    const img = image(4, 3, K);
    set(img, 4, 2, 1, 0xffffff);
    const r = checkPalette(img, 4, 3, palette);
    expect(r.offCount).toBe(1);
    expect(r.top).toEqual([{ rgb: 0xffffff, count: 1, x: 2, y: 1 }]);
    expect(formatPaletteReport('games/g/assets/a.png', r)).toBe('games/g/assets/a.png  off-palette 1 px: #ffffff ×1 at 2,1');
  });

  it('lists at most five colours, most frequent first', () => {
    const img = image(8, 1, K);
    [0x010101, 0x020202, 0x020202, 0x030303, 0x040404, 0x050505, 0x060606].forEach((c, x) => set(img, 8, x, 0, c));
    const r = checkPalette(img, 8, 1, palette);
    expect(r.offCount).toBe(7);
    expect(r.top.map((c) => c.rgb)).toEqual([0x020202, 0x010101, 0x030303, 0x040404, 0x050505]);
  });

  it('fails partial alpha', () => {
    const img = image(3, 3, K);
    set(img, 3, 0, 2, K, 128);
    const r = checkPalette(img, 3, 3, palette);
    expect(r).toMatchObject({ partialCount: 1, firstPartial: { x: 0, y: 2 }, offCount: 0 });
    expect(formatPaletteReport('a.png', r)).toContain('partial alpha 1 px, first at 0,2');
  });

  it('ignores the colour of fully transparent pixels', () => {
    const img = image(2, 2, K);
    set(img, 2, 1, 1, 0xff00ff, 0);
    expect(failed(checkPalette(img, 2, 2, palette))).toBe(false);
  });
});

describe('scope', () => {
  it('check:palette skips concept/, fonts/ and fx-* sheets', () => {
    expect(inPaletteScope('games/dead-air/assets/backgrounds/bg_road.png')).toBe(true);
    expect(inPaletteScope('games/dead-air/assets/icon/icon.png')).toBe(true);
    expect(inPaletteScope('games/dead-air/assets/concept/02_drive.png')).toBe(false);
    expect(inPaletteScope('games/dead-air/assets/fonts/font-3x5.png')).toBe(false);
    expect(inPaletteScope('games/dead-air/assets/sprites/sheets/fx-static.png')).toBe(false);
    expect(inPaletteScope('games/dead-air/data/x.png')).toBe(false);
    expect(inPaletteScope('docs/sheet.png')).toBe(false);
  });

  it('check:dither skips concept/ and fx-* but not fonts/', () => {
    expect(inDitherScope('games/dead-air/assets/fonts/font-3x5.png')).toBe(true);
    expect(inDitherScope('games/dead-air/assets/concept/02_drive.png')).toBe(false);
    expect(inDitherScope('games/dead-air/assets/sprites/sheets/fx-tracking.png')).toBe(false);
  });

  it('keeps picked files in scope and reports the others', () => {
    const cwd = process.cwd();
    const { files, skipped } = selectPngs(
      ['games/dead-air/assets/backgrounds/bg_road.png', 'games/dead-air/assets/concept/x.png'],
      inPaletteScope,
      cwd,
    );
    expect(files).toEqual(['games/dead-air/assets/backgrounds/bg_road.png']);
    expect(skipped).toEqual(['games/dead-air/assets/concept/x.png']);
  });
});

describe('pickFiles for .png', () => {
  const exists = (p: string): boolean => p.replaceAll('\\', '/').endsWith('/repo/games/g/assets/a.png');

  it('takes .png arguments', () => {
    expect(pickFiles(['/repo/games/g/assets/a.png', 'b.ts'], '', '/repo', '.png', exists)).toEqual(['/repo/games/g/assets/a.png']);
  });

  it('falls back to a .png path in the hook JSON on stdin', () => {
    const payload = JSON.stringify({ event: { file: '/repo/games/g/assets/a.png' } });
    expect(pickFiles([], payload, '/repo', '.png', exists)).toEqual(['/repo/games/g/assets/a.png']);
  });
});
