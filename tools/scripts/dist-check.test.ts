import { describe, expect, it } from 'vitest';
import { absoluteUrls, emittedName, firstDownload, forbiddenFiles, htmlRefs, missingBootFiles } from './lib/dist-check.ts';

const files = [
  { path: 'index.html', size: 600 },
  { path: 'assets/index-B7GFGypg.js', size: 1_400_000 },
  { path: 'assets/index-Dh3gdi32.css', size: 700 },
  { path: 'assets/icon-256-CHKxLm4B.png', size: 5_000 },
  { path: 'assets/bg_road-AbCdEf12.png', size: 70_000 },
  { path: 'assets/bg_sea-AbCdEf13.png', size: 90_000 },
  { path: 'assets/hero-12345678.png', size: 37_000 },
  { path: 'assets/hero-87654321.json', size: 160 },
  { path: 'assets/wind-a_b-c_d1.ogg', size: 150_000 },
];
const html = '<link rel="icon" href="./assets/icon-256-CHKxLm4B.png" /><script type="module" src="./assets/index-B7GFGypg.js"></script>';

describe('forbiddenFiles', () => {
  it('flags WAV, GIF, concept, previews and the playtest page', () => {
    expect(
      forbiddenFiles([
        { path: 'assets/a-12345678.wav', size: 1 },
        { path: 'assets/walk-12345678.gif', size: 1 },
        { path: 'concept/02_drive.png', size: 1 },
        { path: 'assets/02_drive-12345678.png', size: 1 },
        { path: 'sprites/previews/x.png', size: 1 },
        { path: 'playtest/index.html', size: 1 },
        ...files,
      ]),
    ).toEqual([
      'assets/a-12345678.wav',
      'assets/walk-12345678.gif',
      'concept/02_drive.png',
      'assets/02_drive-12345678.png',
      'sprites/previews/x.png',
      'playtest/index.html',
    ]);
  });
});

describe('absoluteUrls', () => {
  it('passes relative URLs', () => {
    expect(absoluteUrls(html, [{ path: 'a.js', text: 'new URL("bg_road-AbCdEf12.png", import.meta.url); "https://phaser.io"' }])).toEqual([]);
    expect(absoluteUrls('', [{ path: 'a.js', text: 'load(`/${e}.json`)' }])).toEqual([]);
  });

  it('flags a leading slash, a protocol-relative URL and an http asset', () => {
    expect(absoluteUrls('<script src="/assets/index.js"></script>', [])).toEqual(['index.html: /assets/index.js']);
    expect(absoluteUrls('', [{ path: 'a.js', text: 'load("/assets/bg-12345678.png")' }])).toEqual(['a.js: /assets/bg-12345678.png']);
    expect(absoluteUrls('', [{ path: 'b.css', text: 'background: url(//cdn.example/x.png)' }])).toEqual(['b.css: //cdn.example/x.png']);
    expect(absoluteUrls('', [{ path: 'c.js', text: "'https://cdn.example/a.ogg'" }])).toEqual(['c.js: https://cdn.example/a.ogg']);
  });
});

describe('first download', () => {
  it('reads the original name back from the emitted one', () => {
    expect(emittedName('assets/bg_road-AbCdEf12.png')).toBe('bg_road.png');
    expect(emittedName('assets/wind-a_b-c_d1.ogg')).toBe('wind.ogg');
    expect(emittedName('index.html')).toBeNull();
  });

  it('lists index.html, its references, the JS and CSS and the boot files', () => {
    expect(htmlRefs(html)).toEqual(['assets/icon-256-CHKxLm4B.png', 'assets/index-B7GFGypg.js']);
    const d = firstDownload(files, html, ['bg_road.png', 'hero.png', 'wind.ogg']);
    expect(d.files).toEqual([
      'assets/bg_road-AbCdEf12.png',
      'assets/hero-12345678.png',
      'assets/icon-256-CHKxLm4B.png',
      'assets/index-B7GFGypg.js',
      'assets/index-Dh3gdi32.css',
      'assets/wind-a_b-c_d1.ogg',
      'index.html',
    ]);
    expect(d.bytes).toBe(600 + 1_400_000 + 700 + 5_000 + 70_000 + 37_000 + 150_000);
  });

  it('reports boot files with no emitted copy', () => {
    expect(missingBootFiles(files, ['bg_road.png', 'door.png'])).toEqual(['door.png']);
  });
});
