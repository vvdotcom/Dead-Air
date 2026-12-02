// Reads stdin when it is a pipe (hooks send JSON), with a timeout so a pipe that never closes can't hang.
import { existsSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';

export function readStdin(timeoutMs: number): Promise<string> {
  if (process.stdin.isTTY) return Promise.resolve('');
  return new Promise((done) => {
    let text = '';
    const finish = (): void => {
      clearTimeout(timer);
      process.stdin.removeAllListeners();
      process.stdin.pause();
      process.stdin.destroy();
      done(text);
    };
    const timer = setTimeout(finish, timeoutMs);
    process.stdin.setEncoding('utf8');
    process.stdin.on('data', (chunk: string) => {
      text += chunk;
    });
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
  });
}

function collectStrings(value: unknown, out: string[]): void {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((v) => collectStrings(v, out));
  else if (value !== null && typeof value === 'object') Object.values(value).forEach((v) => collectStrings(v, out));
}

/** Paths with extension `ext` that exist, taken from argv first, else from any string in the stdin text (JSON or plain). */
export function pickFiles(
  args: readonly string[],
  stdinText: string,
  cwd: string,
  ext: string,
  exists: (path: string) => boolean = existsSync,
): string[] {
  const hasExt = (p: string): boolean => p.toLowerCase().endsWith(ext);
  const real = (p: string): boolean => exists(isAbsolute(p) ? p : resolve(cwd, p));
  const fromArgs = args.filter((a) => hasExt(a) && real(a));
  if (fromArgs.length > 0) return [...new Set(fromArgs)];

  const candidates: string[] = [];
  const trimmed = stdinText.trim();
  if (trimmed.length === 0) return [];
  try {
    collectStrings(JSON.parse(trimmed), candidates);
  } catch {
    candidates.push(...trimmed.split(/[\s"'`,]+/));
  }
  return [...new Set(candidates.map((c) => c.trim()).filter((c) => hasExt(c) && real(c)))];
}

/** `.ts` paths that exist, taken from argv first, else from any string in the stdin text (JSON or plain). */
export function pickTsFiles(
  args: readonly string[],
  stdinText: string,
  cwd: string,
  exists: (path: string) => boolean = existsSync,
): string[] {
  return pickFiles(args, stdinText, cwd, '.ts', exists);
}
