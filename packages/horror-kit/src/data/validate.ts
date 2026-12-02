// Validates game data files against the kit schemas (JSON Schema draft 2020-12, Ajv strict mode).
import Ajv2020 from 'ajv/dist/2020.js';
import type { ErrorObject, ValidateFunction } from 'ajv/dist/2020.js';
import addFormats from 'ajv-formats';
import { DATA_ROLES, type DataError, type KitData, type Manifest, type Role } from './types.ts';

export interface Validator {
  /** Roles that have a compiled schema. */
  roles: readonly string[];
  /** Schema files that failed to compile. */
  compileErrors: DataError[];
  /** Errors of one document against a role's schema (no `file` filled in). */
  validate(role: string, doc: unknown): Omit<DataError, 'file'>[];
}

const SCHEMA_SUFFIX = '.schema.json';

function formatError(e: ErrorObject): Omit<DataError, 'file'> {
  const params = e.params as Record<string, unknown>;
  let message = e.message ?? 'invalid';
  if (typeof params['additionalProperty'] === 'string') message += `: ${params['additionalProperty']}`;
  if (Array.isArray(params['allowedValues'])) message += `: ${params['allowedValues'].join(', ')}`;
  return { pointer: e.instancePath === '' ? '/' : e.instancePath, message };
}

/** Compiles every schema; keyed by file name (`economy.schema.json` gives role `economy`). */
export function createValidator(schemaFiles: Record<string, unknown>): Validator {
  const ajv = new Ajv2020({ strict: true, strictRequired: false, allowUnionTypes: true, allErrors: true });
  addFormats(ajv);
  const compiled = new Map<string, ValidateFunction>();
  const compileErrors: DataError[] = [];
  for (const [file, schema] of Object.entries(schemaFiles).sort(([a], [b]) => a.localeCompare(b))) {
    if (!file.endsWith(SCHEMA_SUFFIX)) continue;
    const role = file.slice(0, -SCHEMA_SUFFIX.length);
    try {
      compiled.set(role, ajv.compile(schema as object));
    } catch (err) {
      compileErrors.push({ file, pointer: '/', message: `schema does not compile: ${err instanceof Error ? err.message : String(err)}` });
    }
  }
  return {
    roles: [...compiled.keys()],
    compileErrors,
    validate(role, doc) {
      const fn = compiled.get(role);
      if (!fn) return [{ pointer: '/', message: `no kit schema for role "${role}"` }];
      return fn(doc) ? [] : (fn.errors ?? []).map(formatError);
    },
  };
}

export interface DataSetResult {
  data: KitData | null;
  errors: DataError[];
}

/** Validates a set of data files (keyed by file name) through the game's manifest. */
export function validateDataSet(files: Record<string, unknown>, manifest: Manifest, validator: Validator): DataSetResult {
  const errors: DataError[] = [...validator.compileErrors];
  const byRole = new Map<Role, string>();

  for (const file of Object.keys(files).sort()) {
    const role = manifest[file];
    if (!role) {
      errors.push({ file, pointer: '/', message: 'no role for this file in the game manifest' });
      continue;
    }
    const other = byRole.get(role);
    if (other) {
      errors.push({ file, pointer: '/', message: `role "${role}" is already given to ${other}` });
      continue;
    }
    byRole.set(role, file);
    for (const e of validator.validate(role, files[file])) errors.push({ file, ...e });
  }

  for (const [file, role] of Object.entries(manifest)) {
    if (!(file in files)) errors.push({ file, pointer: '/', message: `listed in the game manifest (role "${role}") but missing` });
  }
  for (const role of DATA_ROLES) {
    if (!byRole.has(role) && !Object.values(manifest).includes(role)) {
      errors.push({ file: '(manifest)', pointer: '/', message: `no data file for role "${role}"` });
    }
  }

  if (errors.length > 0) return { data: null, errors };
  const data = Object.fromEntries([...byRole].map(([role, file]) => [role, files[file]])) as unknown as KitData;
  return { data, errors };
}

/** Reverse lookup used for messages and log sources: role -> file name. */
export function fileOfRole(manifest: Manifest, role: Role): string {
  return Object.keys(manifest).find((f) => manifest[f] === role) ?? `${role}.json`;
}
