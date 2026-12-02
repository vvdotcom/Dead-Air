import { describe, expect, it } from 'vitest';
import { PanelRegistry, SLOTS, type Slot } from './registry.ts';

const panel = (slot: Slot, id: string) => ({ slot, id });

describe('PanelRegistry', () => {
  it('registers one panel per slot', () => {
    const r = new PanelRegistry<ReturnType<typeof panel>>();
    expect(r.register(panel('area', 'area-stub'))).toBeNull();
    expect(r.get('area')?.id).toBe('area-stub');
    expect(r.get('van')).toBeUndefined();
  });

  it('replaces the earlier panel of a slot and says which one', () => {
    const r = new PanelRegistry<ReturnType<typeof panel>>();
    r.register(panel('area', 'area-stub'));
    expect(r.register(panel('area', 'farmhouse'))).toBe('area-stub');
    expect(r.get('area')?.id).toBe('farmhouse');
    expect(r.ids()).toEqual({ area: 'farmhouse' });
  });

  it('refuses an unknown slot', () => {
    const r = new PanelRegistry<{ slot: Slot; id: string }>();
    expect(() => r.register({ slot: 'roof' as Slot, id: 'x' })).toThrow('unknown slot');
  });

  it('has a slot for every phase plus the standoff and fight overlays', () => {
    expect([...SLOTS]).toEqual(['dusk', 'drive', 'park', 'area', 'standoff', 'fight', 'confrontation', 'van', 'sell', 'dawn', 'ended']);
  });
});
