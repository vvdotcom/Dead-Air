import { describe, expect, it } from 'vitest';
import { createValidator, fileOfRole, validateDataSet } from './validate.ts';
import { DATA_ROLES, type Manifest } from './types.ts';

const objectSchema = { $schema: 'https://json-schema.org/draft/2020-12/schema', type: 'object' };
const everyRole = Object.fromEntries(DATA_ROLES.map((r) => [`${r}.schema.json`, objectSchema]));
const manifest: Manifest = Object.fromEntries(DATA_ROLES.map((r) => [`${r}.json`, r]));
const files = Object.fromEntries(DATA_ROLES.map((r) => [`${r}.json`, {}]));

describe('createValidator', () => {
  it('compiles schemas keyed by file name into roles', () => {
    const v = createValidator(everyRole);
    expect([...v.roles].sort()).toEqual([...DATA_ROLES].sort());
    expect(v.compileErrors).toEqual([]);
  });

  it('reports a schema that fails strict compile', () => {
    const v = createValidator({ 'bad.schema.json': { type: 'object', properties: { a: { type: 'strnig' } } } });
    expect(v.compileErrors).toHaveLength(1);
    expect(v.compileErrors[0]?.file).toBe('bad.schema.json');
  });

  it('reports pointer and message, with the extra property named', () => {
    const v = createValidator({
      'thing.schema.json': {
        type: 'object',
        properties: { n: { type: 'integer' }, kind: { enum: ['a', 'b'] } },
        additionalProperties: false,
      },
    });
    expect(v.validate('thing', { n: 1 })).toEqual([]);
    const errors = v.validate('thing', { n: 'x', kind: 'c', extra: 1 });
    expect(errors).toContainEqual({ pointer: '/n', message: 'must be integer' });
    expect(errors.some((e) => e.pointer === '/kind' && e.message.includes('a, b'))).toBe(true);
    expect(errors.some((e) => e.pointer === '/' && e.message.endsWith(': extra'))).toBe(true);
  });

  it('reports a role without schema', () => {
    expect(createValidator({}).validate('nope', {})).toEqual([{ pointer: '/', message: 'no kit schema for role "nope"' }]);
  });
});

describe('validateDataSet', () => {
  const v = createValidator(everyRole);

  it('assembles KitData keyed by role when everything is valid', () => {
    const result = validateDataSet(files, manifest, v);
    expect(result.errors).toEqual([]);
    expect(Object.keys(result.data ?? {}).sort()).toEqual([...DATA_ROLES].sort());
  });

  it('rejects a file with no role in the manifest', () => {
    const result = validateDataSet({ ...files, 'new.json': {} }, manifest, v);
    expect(result.data).toBeNull();
    expect(result.errors).toContainEqual({ file: 'new.json', pointer: '/', message: 'no role for this file in the game manifest' });
  });

  it('rejects a manifest file that is missing', () => {
    const { 'game.json': _drop, ...rest } = files;
    const result = validateDataSet(rest, manifest, v);
    expect(result.errors.some((e) => e.file === 'game.json' && e.message.includes('missing'))).toBe(true);
  });

  it('rejects a role with no data file', () => {
    const { 'game.json': _g, ...m } = manifest;
    const { 'game.json': _f, ...rest } = files;
    const result = validateDataSet(rest, m, v);
    expect(result.errors).toContainEqual({ file: '(manifest)', pointer: '/', message: 'no data file for role "game"' });
  });

  it('rejects two files for one role', () => {
    const result = validateDataSet({ ...files, 'game2.json': {} }, { ...manifest, 'game2.json': 'game' }, v);
    expect(result.errors.some((e) => e.file === 'game2.json' && e.message.includes('already'))).toBe(true);
  });

  it('carries schema errors with the file name', () => {
    const strict = createValidator({ ...everyRole, 'game.schema.json': { type: 'object', required: ['title'] } });
    const result = validateDataSet(files, manifest, strict);
    expect(result.errors).toContainEqual({ file: 'game.json', pointer: '/', message: "must have required property 'title'" });
  });
});

describe('fileOfRole', () => {
  it('finds the file of a role', () => {
    expect(fileOfRole({ 'stuff.json': 'economy' }, 'economy')).toBe('stuff.json');
    expect(fileOfRole({}, 'economy')).toBe('economy.json');
  });
});
