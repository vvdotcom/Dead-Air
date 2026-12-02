// Compiles a JSON Schema (2020-12, with formats) into a check for the save envelope and a game's state (Req 4.2).
import Ajv2020 from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import type { Check } from './envelope.ts';

export function compileCheck(schema: object): Check {
  const ajv = new Ajv2020({ strict: true, strictRequired: false, allowUnionTypes: true, allErrors: false });
  addFormats(ajv);
  const validate = ajv.compile(schema);
  return (value) => {
    if (validate(value)) return null;
    const e = validate.errors?.[0];
    return e ? `${e.instancePath || '/'} ${e.message ?? 'is not valid'}` : 'is not valid';
  };
}
