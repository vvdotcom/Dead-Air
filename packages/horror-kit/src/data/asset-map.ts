// Asset path → URL, built from a bundler glob (`{ '../../assets/x/y.png': '/assets/y-hash.png' }`).

export interface AssetMap {
  url(path: string): string;
  has(path: string): boolean;
  paths(): readonly string[];
}

export function createAssetMap(raw: Readonly<Record<string, string>>, prefix: string): AssetMap {
  const norm = prefix.replaceAll('\\', '/');
  const urls = new Map<string, string>();
  for (const [key, url] of Object.entries(raw)) {
    const k = key.replaceAll('\\', '/');
    urls.set(k.startsWith(norm) ? k.slice(norm.length) : k, url);
  }
  const sorted = [...urls.keys()].sort();
  return {
    url(path) {
      const u = urls.get(path.replaceAll('\\', '/'));
      if (u === undefined) throw new Error(`asset not found: ${path}`);
      return u;
    },
    has: (path) => urls.has(path.replaceAll('\\', '/')),
    paths: () => sorted,
  };
}

/** 'backgrounds/bg_road.png' → 'bg_road'. */
export function fileStem(path: string): string {
  const base = path.replaceAll('\\', '/').split('/').pop() ?? '';
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(0, dot) : base;
}
