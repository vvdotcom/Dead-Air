// Exit prompts and keys in the Area scene (exploration Req 3.1, 3.4): which key takes an exit and what its prompt says.
// Stairs and ladders go up or down by the floors (or into a room with its own screen: up); doors open; the van exit
// takes Tab. Pure: the scene sends the Commands.
import { MAIN_SCREEN, type AreaMap, type ExitGeom } from 'horror-kit';
import { KEY_LABELS, type PressAction } from './area-keys.ts';

export type ExitWay = 'up' | 'down' | 'door' | 'van';

export function exitWay(map: AreaMap, exit: ExitGeom): ExitWay {
  if (exit.kind === 'van') return 'van';
  if (exit.kind === 'door') return 'door';
  const from = map.rooms.get(exit.from);
  const to = exit.to === null ? undefined : map.rooms.get(exit.to);
  if (!from || !to) return 'up';
  if (from.screen === to.screen) return to.floor < from.floor ? 'up' : 'down';
  return to.screen === MAIN_SCREEN ? 'down' : 'up';
}

/**
 * The prompt text: key letter and label (`W UP`, `S DOWN`, `E OPEN`, `TAB TO VAN`). An exit's own `label` (an
 * explore.labels key, spec farmhouse-v2: the tunnel's GO IN / GO BACK) replaces the kind's word.
 */
export function exitPrompt(way: ExitWay, labels: Readonly<Record<string, string>>, label: string | null = null): string {
  if (label !== null) {
    const key = way === 'up' ? KEY_LABELS.up : way === 'down' ? KEY_LABELS.down : way === 'van' ? KEY_LABELS.van : KEY_LABELS.interact;
    return `${key} ${labels[label] ?? ''}`;
  }
  switch (way) {
    case 'up':
      return `${KEY_LABELS.up} ${labels['up'] ?? ''}`;
    case 'down':
      return `${KEY_LABELS.down} ${labels['down'] ?? ''}`;
    case 'door':
      return `${KEY_LABELS.interact} ${labels['door'] ?? ''}`;
    case 'van':
      return `${KEY_LABELS.van} ${labels['van'] ?? ''}`;
  }
}

/** Whether a press takes the exit: W/↑ or S/↓ (either way, so a wrong guess still works) or E for stairs, ladders and doors; Tab for the van. */
export function pressTakes(way: ExitWay, press: PressAction): boolean {
  if (way === 'van') return press === 'van';
  return press === 'up' || press === 'down' || press === 'interact';
}

/** The van exit of the area (where the player comes back from the van), or null. */
export function vanExit(map: AreaMap): ExitGeom | null {
  for (const room of map.rooms.values()) for (const exit of room.exits) if (exit.kind === 'van') return exit;
  return null;
}

/** The locked exit's prompt (spec farmhouse-v2 Req 8.4): `E UNLOCK` with its key carried, else `LOCKED` (no key to press). */
export function lockedPrompt(labels: Readonly<Record<string, string>>, hasKey: boolean): string {
  return hasKey ? `${KEY_LABELS.interact} ${labels['unlock'] ?? ''}` : (labels['locked'] ?? '');
}
