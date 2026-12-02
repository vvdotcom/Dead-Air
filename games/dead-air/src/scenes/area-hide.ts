// Hiding in the Area scene (spec farmhouse-v2 Req 9, design D12): hold E at a `hide` hotspot (under the bed, the
// bathtub). While held the player is hidden: the sprite and the viewfinder corners are not drawn, walking, recording, the
// light and item use are off, and each live tick carries `hide: <spot>` so the kit charges Noise and Nerve. Releasing E
// brings the player out where they hid. Allocation-free per frame.
import type { Hotspot } from 'horror-kit';
import type { AreaParts } from './area.ts';

export class AreaHide {
  private readonly parts: AreaParts;
  private spot: string | null = null;

  constructor(parts: AreaParts) {
    this.parts = parts;
  }

  /** One frame: hidden while E is held at a hide spot in reach (and the scene is not otherwise blocked). */
  frame(eHeld: boolean, hotspot: Hotspot | null, allowed: boolean): string | null {
    const next = allowed && eHeld && hotspot !== null && hotspot.kind === 'hide' ? hotspot.id : null;
    if (next !== this.spot) {
      this.spot = next;
      this.parts.player.sprite.setVisible(next === null);
      this.parts.events.emit({ type: 'hidden', spot: next });
    }
    return this.spot;
  }

  /** The hide spot the player is in, or null. */
  hiding(): string | null {
    return this.spot;
  }
}
