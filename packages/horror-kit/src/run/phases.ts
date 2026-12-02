// The phase transition table of Req 8.1, as data.
import type { Phase } from './state.ts';

export interface Transition {
  from: Phase | 'any';
  to: Phase;
  when: string;
}

export const TRANSITIONS: readonly Transition[] = [
  { from: 'dusk', to: 'drive', when: 'a call is chosen' },
  { from: 'dusk', to: 'dawn', when: 'no call is left' },
  { from: 'drive', to: 'park', when: 'every drawn event is resolved and the player arrives' },
  { from: 'drive', to: 'dawn', when: 'stranded' },
  { from: 'park', to: 'area', when: 'a parking spot is chosen' },
  { from: 'area', to: 'van', when: 'the player walks to the van, or nerve reaches 0' },
  { from: 'van', to: 'area', when: 'the player walks back' },
  { from: 'area', to: 'confrontation', when: 'chain complete is set' },
  { from: 'confrontation', to: 'van', when: 'the confrontation is resolved' },
  { from: 'van', to: 'sell', when: 'the player ends the night' },
  { from: 'drive', to: 'sell', when: 'the clock reaches clock.end' },
  { from: 'park', to: 'sell', when: 'the clock reaches clock.end' },
  { from: 'area', to: 'sell', when: 'the clock reaches clock.end' },
  { from: 'confrontation', to: 'sell', when: 'the clock reaches clock.end' },
  { from: 'sell', to: 'dawn', when: 'the player goes to dawn, or the latest buyer deadline' },
  { from: 'van', to: 'dawn', when: 'gas reaches 0 (stranded)' },
  { from: 'area', to: 'dawn', when: 'gas reaches 0 (stranded)' },
  { from: 'sell', to: 'dawn', when: 'gas reaches 0 (stranded)' },
  { from: 'dawn', to: 'dusk', when: 'a night is left' },
  { from: 'dawn', to: 'ended', when: 'the last night' },
  { from: 'any', to: 'ended', when: 'Static reaches its maximum' },
];

export function canTransition(from: Phase, to: Phase): boolean {
  return TRANSITIONS.some((t) => (t.from === from || t.from === 'any') && t.to === to);
}
