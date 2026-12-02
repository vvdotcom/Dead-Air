// Which kit schema (role) each NIGHT STRINGER data file is validated against.
// Used by the playtest page and by `pnpm validate:data`. Type-only imports, so Node can run it as is.
import type { Manifest } from 'horror-kit';

export const manifest: Manifest = {
  'areas.json': 'area',
  'economy.json': 'economy',
  'endings.json': 'endings',
  'entities.json': 'entity',
  'events.json': 'events',
  'game.json': 'game',
  'home.json': 'home',
  'items.json': 'items',
  'puzzles.json': 'puzzle',
  'riders.json': 'riders',
  'scanner.json': 'scanner',
  'standoff.json': 'standoff',
  'upgrades.json': 'upgrades',
};
