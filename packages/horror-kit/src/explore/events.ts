// Area events (spec exploration Req 10, D13): what exploration tells the later rows (standoff, shot, area glue).
// The game emits them; the types live here so the area glue is typed without naming a game.
import type { StandoffOutcome } from '../standoff/types.ts';
import type { HotspotKind } from './hotspots.ts';

export type AreaEvent =
  | { type: 'roomEntered'; room: string; from: string | null }
  | { type: 'entityFramed'; entity: string; framed: boolean; filming: boolean }
  | { type: 'entitySeenOnTape'; entity: string; clip: string; sample: number }
  | { type: 'interacted'; id: string; kind: HotspotKind }
  | { type: 'itemUsed'; item: string; on: string | null }
  // Spec standoff (Req 6.4): a lesser horror's standoff opened in the area, and how it ended (null: the night closed it).
  | { type: 'standoffOpened'; entity: string; where: string }
  | { type: 'standoffEnded'; entity: string; outcome: StandoffOutcome | null }
  // Spec farmhouse-v2 (Req 11.1): the house power changed, the player hid or came out (null), a locked exit opened.
  | { type: 'powerChanged'; fuseFixed: boolean; breakerOn: boolean; lit: readonly string[]; power: number }
  | { type: 'hidden'; spot: string | null }
  | { type: 'exitUnlocked'; to: string };

export type AreaEventType = AreaEvent['type'];

export const AREA_EVENT_TYPES: readonly AreaEventType[] = [
  'roomEntered',
  'entityFramed',
  'entitySeenOnTape',
  'interacted',
  'itemUsed',
  'standoffOpened',
  'standoffEnded',
  'powerChanged',
  'hidden',
  'exitUnlocked',
];

export type AreaEventOf<T extends AreaEventType> = Extract<AreaEvent, { type: T }>;
