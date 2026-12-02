// The Sandbox entries of game.json (`sandbox.backgrounds`), typed, and the area data they point at.
import type { CamcorderConfig, LightPool } from 'horror-kit';
import areaData from '../../data/areas.json';
import gameData from '../../data/game.json';

export interface SandboxVan {
  sheet: string;
  anim: string;
  x: number;
}

export interface SandboxBackground {
  id: string;
  area: string;
  /** Where the OSD signal comes from: the highway bars, or the area's signal spots. */
  signal: 'highway' | 'area';
  live: string;
  tape: string | null;
  groundY: number;
  van: SandboxVan | null;
  lights: readonly LightPool[];
}

export const sandboxBackgrounds = gameData.sandbox.backgrounds as unknown as readonly SandboxBackground[];

/** `game.json` `camcorder`, typed by the kit. */
export const camcorderConfig = gameData.camcorder as unknown as CamcorderConfig;

export function sandboxBackground(i: number): SandboxBackground {
  const b = sandboxBackgrounds[i];
  if (!b) throw new Error(`no Sandbox background ${i} in game.json`);
  return b;
}

/** The area's ambience key (areas.json `ambience`). */
export function areaAmbience(areaId: string): string {
  const area = (areaData.areas as readonly { id: string; ambience?: string }[]).find((a) => a.id === areaId);
  if (!area?.ambience) throw new Error(`area "${areaId}" has no ambience in areas.json`);
  return area.ambience;
}
