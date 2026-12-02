// Error for a manifest file (sprite or audio) that has the wrong shape or an unknown key.

export class ManifestError extends Error {
  readonly file: string;
  readonly path: string;
  readonly problem: string;

  constructor(file: string, path: string, problem: string) {
    super(`${file} ${path}: ${problem}`);
    this.name = 'ManifestError';
    this.file = file;
    this.path = path;
    this.problem = problem;
  }
}

export type Json = Record<string, unknown>;

export function isObject(v: unknown): v is Json {
  return v !== null && typeof v === 'object' && !Array.isArray(v);
}

export function isPositiveInt(v: unknown): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= 1;
}
