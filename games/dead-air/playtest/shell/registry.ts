// Panel registry: one panel per slot; registering again for a slot replaces the earlier panel (Req 14.3).
// Pure (no DOM), so it is unit-tested in Node.

export const SLOTS = ['dusk', 'drive', 'park', 'area', 'standoff', 'fight', 'confrontation', 'van', 'sell', 'dawn', 'ended'] as const;

export type Slot = (typeof SLOTS)[number];

export interface Registrable {
  slot: Slot;
  id: string;
}

export class PanelRegistry<P extends Registrable> {
  private readonly bySlot = new Map<Slot, P>();

  /** Registers a panel; returns the id of the panel it replaced, or null. */
  register(panel: P): string | null {
    if (!(SLOTS as readonly string[]).includes(panel.slot)) throw new Error(`unknown slot "${panel.slot}"`);
    const previous = this.bySlot.get(panel.slot);
    this.bySlot.set(panel.slot, panel);
    return previous ? previous.id : null;
  }

  get(slot: Slot): P | undefined {
    return this.bySlot.get(slot);
  }

  ids(): Record<string, string> {
    return Object.fromEntries([...this.bySlot].map(([slot, p]) => [slot, p.id]));
  }
}
