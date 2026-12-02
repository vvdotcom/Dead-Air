import { describe, expect, it } from 'vitest';
import { canonicalJson, dataHash, fnv1a32 } from './hash.ts';

describe('canonicalJson', () => {
  it('sorts keys at every level', () => {
    expect(canonicalJson({ b: 1, a: { d: [2, { z: 1, y: 2 }], c: null } })).toBe('{"a":{"c":null,"d":[2,{"y":2,"z":1}]},"b":1}');
  });

  it('drops undefined values like JSON.stringify', () => {
    expect(canonicalJson({ a: undefined, b: 1 })).toBe('{"b":1}');
  });

  it('handles primitives', () => {
    expect(canonicalJson('x')).toBe('"x"');
    expect(canonicalJson(1.5)).toBe('1.5');
    expect(canonicalJson(undefined)).toBe('null');
  });
});

describe('fnv1a32', () => {
  it('matches the reference values', () => {
    expect(fnv1a32('')).toBe('811c9dc5');
    expect(fnv1a32('a')).toBe('e40c292c');
    expect(fnv1a32('foobar')).toBe('bf9cf968');
  });
});

describe('dataHash', () => {
  it('does not depend on key order', () => {
    expect(dataHash({ 'a.json': { x: 1, y: 2 }, 'b.json': [] })).toBe(dataHash({ 'b.json': [], 'a.json': { y: 2, x: 1 } }));
  });

  it('changes when a number changes', () => {
    expect(dataHash({ 'a.json': { x: 1 } })).not.toBe(dataHash({ 'a.json': { x: 2 } }));
  });
});
