// Pixel checks on canvas screenshots (camcorder-view Req 2.5, 4.5): decode the PNG, compare colours with the theme, and
// compare regions with the kit's reference renderer run on the background PNG from disk.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import { PNG } from 'pngjs';
import { colourTable, parseTheme, remapReference, type ColourTable, type LightPool, type RemapOptions } from '../../../../packages/horror-kit/src/index.ts';

export interface Image {
  width: number;
  height: number;
  data: Uint8Array;
}

const read = (rel: string): Buffer => readFileSync(fileURLToPath(new URL(rel, import.meta.url)));
const game = JSON.parse(read('../../data/game.json').toString('utf8')) as { theme: string };
export const theme = parseTheme(JSON.parse(read(`../../../../packages/horror-kit/themes/${game.theme}.json`).toString('utf8')), game.theme);
export const table: ColourTable = colourTable(theme);

const rgbOf = (img: Image, x: number, y: number): number => {
  const o = (y * img.width + x) * 4;
  return ((img.data[o] as number) << 16) | ((img.data[o + 1] as number) << 8) | (img.data[o + 2] as number);
};

export const paletteColours = new Set(Object.values(theme.palette).map((h) => Number.parseInt(h.slice(1), 16)));
export const monoColours = new Set((theme.ramps?.mono ?? []).map((k) => Number.parseInt((theme.palette[k] as string).slice(1), 16)));

export function decode(buf: Buffer): Image {
  const png = PNG.sync.read(buf);
  return { width: png.width, height: png.height, data: new Uint8Array(png.data.buffer, png.data.byteOffset, png.data.length) };
}

export function background(file: string): Image {
  return decode(read(`../../assets/backgrounds/${file}`));
}

/** The canvas as pixels (the smoke test runs at DPR 1 and the integer fit, so one canvas pixel is one image pixel). */
export async function canvasShot(page: Page, path?: string): Promise<Image> {
  const buf = await page.locator('#game canvas').screenshot(path ? { path } : {});
  return decode(buf);
}

export type Rect = readonly [x: number, y: number, w: number, h: number];
const inside = (x: number, y: number, rects: readonly Rect[]): boolean => rects.some(([rx, ry, rw, rh]) => x >= rx && x < rx + rw && y >= ry && y < ry + rh);

/** Pixels whose colour is not in `allowed`, skipping `skip` rects: the count and the first few, for the message. */
export function offColours(img: Image, allowed: ReadonlySet<number>, skip: readonly Rect[] = []): { count: number; first: string[] } {
  let count = 0;
  const first: string[] = [];
  for (let y = 0; y < img.height; y++) {
    for (let x = 0; x < img.width; x++) {
      if (inside(x, y, skip)) continue;
      const c = rgbOf(img, x, y);
      if (allowed.has(c)) continue;
      count++;
      if (first.length < 5) first.push(`(${x},${y}) #${c.toString(16).padStart(6, '0')}`);
    }
  }
  return { count, first };
}

/** Pixels of `region` where the canvas differs from the reference renderer run on `src`. */
export function differences(shot: Image, src: Image, region: Rect, pools: readonly LightPool[], opts: RemapOptions): { count: number; first: string[] } {
  const expected = new Uint8Array(src.data.length);
  remapReference(src.data, src.width, src.height, table, pools, opts, expected);
  const want: Image = { width: src.width, height: src.height, data: expected };
  const [rx, ry, rw, rh] = region;
  let count = 0;
  const first: string[] = [];
  for (let y = ry; y < ry + rh; y++) {
    for (let x = rx; x < rx + rw; x++) {
      const a = rgbOf(shot, x, y);
      const b = rgbOf(want, x, y);
      if (a === b) continue;
      count++;
      if (first.length < 5) first.push(`(${x},${y}) got #${a.toString(16).padStart(6, '0')} want #${b.toString(16).padStart(6, '0')}`);
    }
  }
  return { count, first };
}
