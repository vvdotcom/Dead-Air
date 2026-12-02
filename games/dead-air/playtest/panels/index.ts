// Registers the default (stub and placeholder) panels. Later specs register their own to replace them.
import type { Shell } from '../shell/shell.ts';
import { areaExplorePanel } from './area-explore.ts';
import { confrontationPanel } from './confrontation-placeholder.ts';
import { dawnPanel } from './dawn.ts';
import { drivePanel } from './drive.ts';
import { duskPanel } from './dusk.ts';
import { endedPanel } from './ended.ts';
import { fightPanel } from './fight.ts';
import { parkPanel } from './park.ts';
import { sellPanel } from './sell.ts';
import { standoffPanel } from './standoff.ts';
import { vanPanel } from './van.ts';

export function registerDefaultPanels(shell: Shell): void {
  for (const panel of [duskPanel, drivePanel, parkPanel, areaExplorePanel, standoffPanel, fightPanel, confrontationPanel, vanPanel, sellPanel, dawnPanel, endedPanel]) {
    shell.register(panel);
  }
}
