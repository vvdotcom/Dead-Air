// Every theme file validates against theme.schema.json, and its ramps parse (Req 1.4).
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { themeJson } from '../__fixtures__/theme.ts';
import { createValidator } from '../data/validate.ts';
import { parseTheme } from './palette.ts';

const schemasDir = fileURLToPath(new URL('../../schemas/', import.meta.url));
const themesDir = fileURLToPath(new URL('../../themes/', import.meta.url));
const validator = createValidator({ 'theme.schema.json': JSON.parse(readFileSync(schemasDir + 'theme.schema.json', 'utf8')) as unknown });
const themeFiles = readdirSync(themesDir).filter((f) => f.endsWith('.json'));

describe('theme files', () => {
  it('the schema compiles', () => {
    expect(validator.compileErrors).toEqual([]);
  });

  for (const file of themeFiles) {
    it(`${file} validates against theme.schema.json and parses`, () => {
      const json = JSON.parse(readFileSync(themesDir + file, 'utf8')) as unknown;
      expect(validator.validate('theme', json)).toEqual([]);
      expect(() => parseTheme(json, `themes/${file}`)).not.toThrow();
    });
  }

  it('the fixture theme validates', () => {
    expect(validator.validate('theme', themeJson())).toEqual([]);
  });

  it('the schema rejects a ramp map with a missing key', () => {
    const t = themeJson();
    delete ((t['ramps'] as Record<string, unknown>)['LIGHT'] as Record<string, string>)['K'];
    expect(validator.validate('theme', t).some((e) => e.pointer === '/ramps/LIGHT')).toBe(true);
  });
});
