// `pnpm validate:data`: validate every games/*/data/*.json against the kit schemas. Exit 1 on any error.
import { checkGameData } from './lib/check-game-data.ts';
import { listGames } from './lib/load-game-data.ts';

let total = 0;
for (const game of listGames()) {
  if (!game.dataDir) {
    console.log(`validate:data: games/${game.name}: no data folder, skipped`);
    continue;
  }
  const result = await checkGameData(game);
  for (const e of result.errors) {
    const where = e.file.endsWith('.schema.json') ? `packages/horror-kit/schemas/${e.file}` : `games/${game.name}/data/${e.file}`;
    console.log(`${where}  ${e.pointer}  ${e.message}`);
  }
  console.log(`validate:data: games/${game.name}: ${Object.keys(result.files).length} files, ${result.errors.length} error(s)`);
  total += result.errors.length;
}
process.exit(total > 0 ? 1 : 0);
