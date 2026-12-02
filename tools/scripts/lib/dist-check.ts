// Pure checks on a built web folder (Req 10.2–10.4): only runtime files, relative URLs, first-download size.

export interface DistFile {
  /** Relative to dist, with '/'. */
  path: string;
  size: number;
}

export interface CodeFile {
  path: string;
  text: string;
}

/** Files that must never ship: WAV sources, GIF previews, concept art, sprite previews, the playtest page. */
export function forbiddenFiles(files: readonly DistFile[]): string[] {
  return files
    .map((f) => f.path)
    .filter(
      (p) =>
        /\.(wav|gif)$/i.test(p) ||
        /(^|\/)(concept|previews|playtest)(\/|$)/.test(p) ||
        // concept frames are named like 02_drive.png (emitted as 02_drive-<hash>.png)
        /(^|\/)\d\d[ab]?_[a-z0-9_]+(-[A-Za-z0-9_-]{8})?\.png$/.test(p),
    );
}

const HTML_ATTR = /\b(?:src|href)\s*=\s*["']([^"']+)["']/gi;
const ASSET_EXT = '(?:png|ogg|json|xml|css|js|woff2?)';
// A literal path (letters, digits, _ . - /), so template expressions like `/${name}.json` in library code don't count.
const ABS_IN_CODE = new RegExp(`["'\`(]\\s*(\\/(?!\\/)[\\w./-]*\\.${ASSET_EXT}|(?:https?:)?\\/\\/[\\w.:/-]+\\.${ASSET_EXT})(?=["'\`)?#\\s])`, 'g');

/** URLs in index.html and asset references in the JS/CSS that are absolute (leading '/', '//' or http(s)). */
export function absoluteUrls(html: string, code: readonly CodeFile[]): string[] {
  const out: string[] = [];
  for (const m of html.matchAll(HTML_ATTR)) {
    const url = m[1] ?? '';
    if (url.startsWith('/') || /^https?:/i.test(url)) out.push(`index.html: ${url}`);
  }
  for (const f of code) for (const m of f.text.matchAll(ABS_IN_CODE)) out.push(`${f.path}: ${m[1] ?? ''}`);
  return out;
}

/** The files referenced by index.html (src/href), relative to dist. */
export function htmlRefs(html: string): string[] {
  return [...html.matchAll(HTML_ATTR)].map((m) => (m[1] ?? '').replace(/^\.\//, '')).filter((u) => !/^[a-z]+:|^\//i.test(u));
}

/** Vite's emitted name: assets/<name>-<8-char hash><.ext>. */
export function emittedName(path: string): string | null {
  const m = /^assets\/(.+)-[A-Za-z0-9_-]{8}(\.[A-Za-z0-9]+)$/.exec(path);
  return m ? `${m[1]}${m[2]}` : null;
}

/** index.html, every file it references, every .js and .css, and the emitted copies of the named boot files. */
export function firstDownload(files: readonly DistFile[], html: string, bootFiles: readonly string[]): { bytes: number; files: string[] } {
  const wanted = new Set(bootFiles);
  const refs = new Set(htmlRefs(html));
  const picked = files.filter((f) => {
    if (f.path === 'index.html' || refs.has(f.path) || /\.(js|css)$/.test(f.path)) return true;
    const name = emittedName(f.path);
    return name !== null && wanted.has(name);
  });
  return { bytes: picked.reduce((n, f) => n + f.size, 0), files: picked.map((f) => f.path).sort() };
}

/** Boot files that have no emitted copy (a renamed asset would otherwise drop out of the size silently). */
export function missingBootFiles(files: readonly DistFile[], bootFiles: readonly string[]): string[] {
  const emitted = new Set(files.map((f) => emittedName(f.path)).filter((n): n is string => n !== null));
  return bootFiles.filter((b) => !emitted.has(b));
}

export function mb(bytes: number): string {
  return (bytes / (1024 * 1024)).toFixed(2);
}
