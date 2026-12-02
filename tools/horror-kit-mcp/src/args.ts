// Command line: --root <repo> (default: the working folder), --game <id> (default: the only folder in games/),
// --saves <dir> (the save folder list_saves reads when no dir is given).
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';

export interface Options {
  root: string;
  game: string;
  saves: string | null;
}

/** A start-up problem: the server prints it on one line and exits with code 1. */
export class StartError extends Error {}

const FLAGS = new Set(['--root', '--game', '--saves']);

export function parseArgs(argv: readonly string[], cwd: string): Options {
  let root = cwd;
  let game: string | null = null;
  let saves: string | null = null;
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i] ?? '';
    if (!FLAGS.has(flag)) throw new StartError(`unknown argument "${flag}" (use --root, --game, --saves)`);
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) throw new StartError(`${flag} needs a value`);
    i += 1;
    if (flag === '--root') root = resolve(cwd, value);
    else if (flag === '--game') game = value;
    else saves = resolve(cwd, value);
  }

  const gamesDir = join(root, 'games');
  if (!existsSync(gamesDir)) throw new StartError(`no games/ folder in ${root}`);
  if (!existsSync(join(root, 'packages', 'horror-kit'))) throw new StartError(`no packages/horror-kit/ folder in ${root}`);
  const games = readdirSync(gamesDir).filter((n) => statSync(join(gamesDir, n)).isDirectory()).sort();
  if (game === null) {
    const only = games.length === 1 ? games[0] : undefined;
    if (only === undefined) throw new StartError(games.length === 0 ? 'no game folder in games/' : `several games in games/ (${games.join(', ')}): pass --game <id>`);
    game = only;
  } else if (!games.includes(game)) {
    throw new StartError(`no game "${game}" in games/ (found: ${games.join(', ') || 'none'})`);
  }
  return { root, game, saves };
}
