// Loads every data file and every kit schema through Vite globs (no hard-coded file list, Req 3.1).
const dataModules = import.meta.glob('../../data/*.json', { eager: true, import: 'default' });
const schemaModules = import.meta.glob('../../../../packages/horror-kit/schemas/*.schema.json', { eager: true, import: 'default' });

function byFileName(modules: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const path of Object.keys(modules).sort()) {
    const name = path.split('/').pop() ?? path;
    out[name] = structuredClone(modules[path]);
  }
  return out;
}

export interface LoadedData {
  files: Record<string, unknown>;
  schemas: Record<string, unknown>;
  /** The file corrupted by `?break=<file>` (dev only), if any. */
  broken: string | null;
}

export function loadData(search: string): LoadedData {
  const files = byFileName(dataModules);
  const schemas = byFileName(schemaModules);
  let broken: string | null = null;
  if (import.meta.env.DEV) {
    const name = new URLSearchParams(search).get('break');
    if (name !== null && name in files) {
      files[name] = { broken: true };
      broken = name;
    }
  }
  return { files, schemas, broken };
}
