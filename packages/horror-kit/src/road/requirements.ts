// Option requirements: `rider:<id>`, `item:<id>`, `signal>=<n>` (Req 7.2).
import type { KitData } from '../data/types.ts';
import { barsAt } from '../meters/signal.ts';
import type { RunState } from '../run/state.ts';

export type Requirement = { kind: 'rider'; id: string } | { kind: 'item'; id: string } | { kind: 'signal'; min: number };

export function parseRequirement(text: string): Requirement | null {
  let m = /^rider:([a-z0-9-]+)$/.exec(text);
  if (m) return { kind: 'rider', id: m[1] ?? '' };
  m = /^item:([a-z0-9-]+)$/.exec(text);
  if (m) return { kind: 'item', id: m[1] ?? '' };
  m = /^signal>=([0-9]+)$/.exec(text);
  if (m) return { kind: 'signal', min: Number(m[1]) };
  return null;
}

export interface RequirementCheck {
  met: boolean;
  reason: string | null;
}

/** Whether a requirement holds now. No requirement always holds. */
export function requirementMet(text: string | undefined, state: RunState, data: KitData): RequirementCheck {
  if (text === undefined) return { met: true, reason: null };
  const req = parseRequirement(text);
  if (!req) return { met: false, reason: `unknown requirement "${text}"` };
  switch (req.kind) {
    case 'rider': {
      const name = data.riders.riders.find((r) => r.id === req.id)?.name ?? req.id;
      return state.rider?.id === req.id ? { met: true, reason: null } : { met: false, reason: `needs ${name} riding along` };
    }
    case 'item': {
      const name = data.items.items.find((i) => i.id === req.id)?.name ?? req.id;
      return (state.inventory[req.id] ?? 0) > 0 ? { met: true, reason: null } : { met: false, reason: `needs a ${name}` };
    }
    case 'signal': {
      const { bars } = barsAt(state.location, state, data);
      return bars >= req.min ? { met: true, reason: null } : { met: false, reason: `needs ${req.min} bar(s) of signal (${bars} here)` };
    }
  }
}
