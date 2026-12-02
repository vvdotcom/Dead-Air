import { describe, expect, it } from 'vitest';
import Ajv2020 from 'ajv/dist/2020.js';

describe('ajv interop', () => {
  it('constructs Ajv2020 from the default import and validates', () => {
    const ajv = new Ajv2020({ strict: true });
    const validate = ajv.compile({ type: 'object', properties: { n: { type: 'integer' } }, required: ['n'] });
    expect(validate({ n: 1 })).toBe(true);
    expect(validate({ n: 'x' })).toBe(false);
  });
});
