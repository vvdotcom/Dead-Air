// The asset manifests and the keys in game.json agree with the files on disk (workspace Req 4.5).
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { animOf, fileStem, parseAudioManifest, parseSpriteManifest, sheetOf, shippedAudioFile, soundOf } from 'horror-kit';
import { describe, expect, it } from 'vitest';
import { repoRoot } from '../../../tools/scripts/lib/load-game-data.ts';
import { readPng, readPngSize } from '../../../tools/scripts/lib/png.ts';

const assets = join(repoRoot, 'games', 'dead-air', 'assets');
const sheetsDir = join(assets, 'sprites', 'sheets');
const readJson = (path: string): unknown => JSON.parse(readFileSync(path, 'utf8'));

const sprites = parseSpriteManifest(readJson(join(assets, 'sprites', 'anims.json')), 'assets/sprites/anims.json');
const audio = parseAudioManifest(readJson(join(assets, 'audio', 'audio.json')), 'assets/audio/audio.json');

interface GameKeys {
  boot: { backgrounds: string[]; sheets: string[]; fonts: string[] };
  player: { sheet: string; anims: Record<string, string> };
  sandbox: { backgrounds: { live: string; tape: string | null; van: { sheet: string; anim: string } | null }[] };
  camcorder: { tape: { tracking: { sheet: string; anim: string }; static: { sheet: string; anim: string } }; osd: { fonts: Record<string, string> } };
}
const game = readJson(join(repoRoot, 'games', 'dead-air', 'data', 'game.json')) as GameKeys;

describe('anims.json sheets', () => {
  for (const sheet of sprites.sheets.values()) {
    describe(sheet.key, () => {
      const image = join(sheetsDir, sheet.image);

      it('has its image in assets/sprites/sheets', () => {
        expect(existsSync(image)).toBe(true);
      });

      it('is keyed by its image stem', () => {
        expect(sheet.key).toBe(fileStem(sheet.image));
      });

      it('fits its frames in the image', () => {
        const { width, height } = readPngSize(image);
        expect(sheet.columns * sheet.frameWidth).toBeLessThanOrEqual(width);
        expect(Math.ceil(sheet.frames / sheet.columns) * sheet.frameHeight).toBeLessThanOrEqual(height);
      });

      const side = join(sheetsDir, `${sheet.key}.json`);
      if (existsSync(side)) {
        it('matches its side JSON', () => {
          const s = sheetOf(parseSpriteManifest({ sheets: { [sheet.key]: readJson(side) }, anims: [] }, `sheets/${sheet.key}.json`), sheet.key);
          expect(s).toEqual(sheet);
        });
      }
    });
  }
});

describe('audio.json sounds', () => {
  for (const sound of audio.sounds.values()) {
    it(`${sound.key} is keyed by its file stem and has an .ogg`, () => {
      expect(sound.key).toBe(fileStem(sound.file));
      expect(existsSync(join(assets, 'audio', shippedAudioFile(sound.file)))).toBe(true);
    });
  }
});

describe('keys named in game.json', () => {
  it('boot backgrounds exist', () => {
    for (const f of game.boot.backgrounds) expect(existsSync(join(assets, 'backgrounds', f)), f).toBe(true);
  });

  const vans = game.sandbox.backgrounds.flatMap((b) => (b.van ? [b.van] : []));

  it('boot sheets, the player sheet and the van sheets are in anims.json', () => {
    for (const key of [...game.boot.sheets, game.player.sheet, ...vans.map((v) => v.sheet)]) expect(() => sheetOf(sprites, key)).not.toThrow();
  });

  it('player animations exist and belong to the player sheet', () => {
    for (const key of Object.values(game.player.anims)) expect(animOf(sprites, key).sheet).toBe(game.player.sheet);
  });

  it('each van animation belongs to its van sheet', () => {
    for (const v of vans) expect(animOf(sprites, v.anim).sheet).toBe(v.sheet);
  });

  it('the first Sandbox background is in the Boot set; every Sandbox background file exists', () => {
    expect(game.boot.backgrounds).toContain(game.sandbox.backgrounds[0]?.live);
    for (const b of game.sandbox.backgrounds) {
      for (const f of [b.live, b.tape]) if (f !== null) expect(existsSync(join(assets, 'backgrounds', f)), f).toBe(true);
    }
  });

  it('the Boot set loads the sheets the Sandbox and the camcorder use', () => {
    const { tracking, static: stat } = game.camcorder.tape;
    expect(game.boot.sheets).toEqual(expect.arrayContaining([game.player.sheet, ...vans.map((v) => v.sheet), tracking.sheet, stat.sheet]));
    expect(animOf(sprites, tracking.anim).sheet).toBe(tracking.sheet);
    expect(animOf(sprites, stat.anim).sheet).toBe(stat.sheet);
  });

  it('the Boot fonts exist and include the OSD fonts', () => {
    for (const key of game.boot.fonts) {
      for (const ext of ['png', 'xml']) expect(existsSync(join(assets, 'fonts', `${key}.${ext}`)), `${key}.${ext}`).toBe(true);
    }
    expect(game.boot.fonts).toEqual(expect.arrayContaining(Object.values(game.camcorder.osd.fonts)));
  });
});

// Exploration (spec exploration, Req 1.5): props, close-ups, item icons and the measured figures.
interface AreaKeys {
  areas: {
    id: string;
    rooms?: { id: string; background?: string | { live: string; tape?: string }; exits: { prop?: string }[] }[];
    interactables?: { id: string; pickup?: string; inspect?: { live?: string; tape?: string } }[];
    placements?: { entity: string }[];
  }[];
}
interface EntityKeys {
  entities: { id: string; sprite: string; figure?: number[]; anims?: Record<string, string> }[];
}
interface ItemKeys {
  items: { id: string; icon: string }[];
}
const dataDir = join(repoRoot, 'games', 'dead-air', 'data');
const areaKeys = readJson(join(dataDir, 'areas.json')) as AreaKeys;
const entityKeys = readJson(join(dataDir, 'entities.json')) as EntityKeys;
const itemKeys = readJson(join(dataDir, 'items.json')) as ItemKeys;
const playerKeys = readJson(join(dataDir, 'game.json')) as { player: { sheet: string; figure: number[]; anims: Record<string, string> } };

/** The visible box of one frame from the feet (bottom centre), [left, top, width, height]. */
function measuredFigure(sheetKey: string, frame: number): number[] {
  const sheet = sheetOf(sprites, sheetKey);
  const png = readPng(join(sheetsDir, sheet.image));
  const fx = (frame % sheet.columns) * sheet.frameWidth;
  const fy = Math.floor(frame / sheet.columns) * sheet.frameHeight;
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < sheet.frameHeight; y++) {
    for (let x = 0; x < sheet.frameWidth; x++) {
      if ((png.data[((fy + y) * png.width + fx + x) * 4 + 3] ?? 0) === 0) continue;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  const ox = Math.round(sheet.frameWidth * sheet.origin.x);
  const oy = Math.round(sheet.frameHeight * sheet.origin.y);
  return [x0 - ox, y0 - oy, x1 - x0 + 1, y1 - y0 + 1];
}

describe('exploration assets', () => {
  it('every exit prop is an animation in anims.json', () => {
    for (const area of areaKeys.areas) {
      for (const room of area.rooms ?? []) for (const exit of room.exits) if (exit.prop) expect(() => animOf(sprites, exit.prop as string), exit.prop).not.toThrow();
    }
  });

  it('every room background exists', () => {
    for (const area of areaKeys.areas) {
      for (const room of area.rooms ?? []) {
        const bg = room.background;
        const files = typeof bg === 'string' ? [bg] : bg ? [bg.live, ...(bg.tape ? [bg.tape] : [])] : [];
        for (const f of files) expect(existsSync(join(assets, 'backgrounds', f)), f).toBe(true);
      }
    }
  });

  it('every close-up exists in assets/inspect', () => {
    for (const area of areaKeys.areas) {
      for (const it of area.interactables ?? []) {
        for (const f of [it.inspect?.live, it.inspect?.tape]) if (f) expect(existsSync(join(assets, 'inspect', f)), `${it.id}: ${f}`).toBe(true);
      }
    }
  });

  it('every item icon exists in assets/ui/icons', () => {
    for (const item of itemKeys.items) expect(existsSync(join(assets, 'ui', 'icons', `${item.icon}.svg`)), item.icon).toBe(true);
  });

  it('every placed entity has a sprite sheet and an idle animation on it', () => {
    for (const area of areaKeys.areas) {
      for (const p of area.placements ?? []) {
        const e = entityKeys.entities.find((x) => x.id === p.entity);
        expect(e, p.entity).toBeDefined();
        expect(() => sheetOf(sprites, e?.sprite ?? '')).not.toThrow();
        expect(animOf(sprites, e?.anims?.['idle'] ?? '').sheet).toBe(e?.sprite);
      }
    }
  });

  it('the data figures match the PNGs (frame 0 of the idle animation)', () => {
    const idle = animOf(sprites, playerKeys.player.anims['idle'] ?? '');
    expect(playerKeys.player.figure, 'game.json player.figure').toEqual(measuredFigure(playerKeys.player.sheet, idle.frames[0] ?? 0));
    for (const e of entityKeys.entities) {
      if (!e.figure) continue;
      const anim = animOf(sprites, e.anims?.['idle'] ?? '');
      expect(e.figure, `entities.json ${e.id}.figure`).toEqual(measuredFigure(e.sprite, anim.frames[0] ?? 0));
    }
  });
});

// Standoff (spec standoff, Req 1.4): every standoff scene's sheet, still and sound exist; the still is frame 0 (design D17).
interface StandoffKeys {
  entities: { id: string; standoffScene?: SceneKeys; standoffScenes?: Record<string, SceneKeys> }[];
}
interface SceneKeys {
  sheet: string;
  image: string;
  size: number[];
  sfx: string;
}
const standoffKeys = readJson(join(dataDir, 'entities.json')) as StandoffKeys;
// The default picture and the per-place ones (spec farmhouse-v2 D13: the van window).
const standoffScenes = standoffKeys.entities.flatMap((e) => [
  ...(e.standoffScene ? [{ name: e.id, scene: e.standoffScene }] : []),
  ...Object.entries(e.standoffScenes ?? {}).map(([where, scene]) => ({ name: `${e.id} (${where})`, scene })),
]);
const knocks = (readJson(join(dataDir, 'areas.json')) as { areas: { interactables?: { id: string; knock?: { sfx: string } }[] }[] }).areas.flatMap(
  (a) => (a.interactables ?? []).flatMap((it) => (it.knock ? [{ id: it.id, sfx: it.knock.sfx }] : [])),
);

describe('standoff assets', () => {
  for (const { name, scene } of standoffScenes) {
    it(`${name}: the sheet, the still and the sound exist; the still is frame 0 of the sheet`, () => {
      const sheet = sheetOf(sprites, scene.sheet);
      expect([sheet.frameWidth, sheet.frameHeight]).toEqual(scene.size);
      expect(sheet.origin).toEqual({ x: 0, y: 0 });
      expect(() => soundOf(audio, scene.sfx)).not.toThrow();
      const still = readPng(join(assets, 'standoff', scene.image));
      const frames = readPng(join(sheetsDir, sheet.image));
      expect([still.width, still.height]).toEqual(scene.size);
      let differ = 0;
      for (let y = 0; y < still.height; y++) {
        for (let x = 0; x < still.width; x++) {
          const i = (y * still.width + x) * 4;
          const j = (y * frames.width + x) * 4;
          for (let c = 0; c < 4; c++) if (still.data[i + c] !== frames.data[j + c]) differ++;
        }
      }
      expect(differ, `${scene.image} vs frame 0 of ${sheet.image}`).toBe(0);
    });
  }

  it('every knock sound is in audio.json', () => {
    for (const k of knocks) expect(() => soundOf(audio, k.sfx), `${k.id}: ${k.sfx}`).not.toThrow();
  });
});

// The blood trail (spec farmhouse-v2 Req 7.1): every lit-only patch holds pixels of its colours on its room's live
// background, so a moved trail in the art fails here.
interface LitOnlyKeys {
  areas: { background: { live: unknown }; rooms?: { id: string; background?: unknown }[]; litOnly?: { room: string; rect: number[]; colours: string[] }[] }[];
}
const themeKeys = readJson(join(repoRoot, 'packages', 'horror-kit', 'themes', `${(readJson(join(dataDir, 'game.json')) as { theme: string }).theme}.json`)) as { palette: Record<string, string> };

describe('lit-only patches', () => {
  for (const area of (readJson(join(dataDir, 'areas.json')) as LitOnlyKeys).areas) {
    for (const p of area.litOnly ?? []) {
      it(`${p.room} ${p.rect.join(',')}: has its colours on the live background`, () => {
        const own = area.rooms?.find((r) => r.id === p.room)?.background;
        const file = typeof own === 'string' ? own : own && typeof own === 'object' ? (own as { live: string }).live : (area.background.live as string);
        const png = readPng(join(assets, 'backgrounds', file));
        const wanted = new Set(p.colours.map((k) => themeKeys.palette[k]?.toLowerCase()));
        const [x0 = 0, y0 = 0, w = 0, h = 0] = p.rect;
        let n = 0;
        for (let y = y0; y < y0 + h; y++) {
          for (let x = x0; x < x0 + w; x++) {
            const o = (y * png.width + x) * 4;
            const hex = `#${[png.data[o], png.data[o + 1], png.data[o + 2]].map((v) => (v ?? 0).toString(16).padStart(2, '0')).join('')}`;
            if (wanted.has(hex)) n++;
          }
        }
        expect(n).toBeGreaterThan(0);
      });
    }
  }
});
