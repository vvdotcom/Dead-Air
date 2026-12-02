// PNG helpers for the scripts and tests (Node only).
import { closeSync, openSync, readFileSync, readSync } from 'node:fs';
import { PNG } from 'pngjs';

const SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Width and height from the IHDR chunk (the first 24 bytes), without decoding the image. */
export function readPngSize(path: string): { width: number; height: number } {
  const buf = Buffer.alloc(24);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, buf, 0, 24, 0);
  } finally {
    closeSync(fd);
  }
  if (!SIGNATURE.every((b, i) => buf[i] === b) || buf.toString('latin1', 12, 16) !== 'IHDR') {
    throw new Error(`${path}: not a PNG`);
  }
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

export interface Rgba {
  width: number;
  height: number;
  /** 8-bit RGBA, row by row. */
  data: Uint8Array;
}

/** Decodes any PNG colour type and bit depth to 8-bit RGBA (pngjs rescales 16-bit and expands palettes and grey). */
export function readPng(path: string): Rgba {
  const png = PNG.sync.read(readFileSync(path));
  return { width: png.width, height: png.height, data: new Uint8Array(png.data.buffer, png.data.byteOffset, png.data.length) };
}
