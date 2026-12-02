import { describe, expect, it } from 'vitest';
import { createValidator } from 'horror-kit';
import { manifest } from '../src/data/manifest.ts';
import { checkGameData } from '../../../tools/scripts/lib/check-game-data.ts';
import { listGames, readJsonFolder, readSchemas } from '../../../tools/scripts/lib/load-game-data.ts';

const game = listGames().find((g) => g.name === 'dead-air');
if (!game?.dataDir) throw new Error('games/dead-air/data not found');
const { files, parseErrors } = readJsonFolder(game.dataDir);
const validator = createValidator(readSchemas().files);

describe('games/dead-air/data', () => {
  it('every file parses', () => {
    expect(parseErrors).toEqual([]);
  });

  it('every file has a role in the manifest', () => {
    expect(Object.keys(files).filter((f) => !(f in manifest))).toEqual([]);
  });

  for (const [file, role] of Object.entries(manifest)) {
    if (validator.roles.includes(role)) {
      it(`${file} validates against ${role}.schema.json`, () => {
        expect(validator.validate(role, files[file])).toEqual([]);
      });
    } else {
      it.todo(`${file} validates against ${role}.schema.json (schema not written yet)`);
    }
  }

  const missing = Object.values(manifest).filter((role) => !validator.roles.includes(role));
  if (missing.length === 0) {
    it('passes the full check (references and cross-checks)', async () => {
      expect((await checkGameData(game)).errors).toEqual([]);
    });
  } else {
    it.todo('passes the full check (references and cross-checks) once every schema exists');
  }
});
