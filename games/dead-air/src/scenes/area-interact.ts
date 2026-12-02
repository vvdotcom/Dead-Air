// Hotspots, close-ups, pickups and item use in the Area scene (exploration Req 8, 9). The hotspot in reach gets one
// prompt; E dispatches `interact`; 1-9 dispatch `useItem` for the carried item in that position, on the hotspot in reach
// or on the player. Everything is a kit Command; this file shows the result and emits the area events.
import { areaPower, carriedList, hotspotInReach, roomHotspots, type CarriedEntry, type Hotspot, type Theme } from 'horror-kit';
import type Phaser from 'phaser';
import { KEY_LABELS, type PressAction } from './area-keys.ts';
import { CarriedStrip } from './area-carried.ts';
import { AreaBag } from './area-bag.ts';
import { AreaInspect } from './area-inspect.ts';
import type { AreaParts } from './area.ts';
import { camcorderConfig } from './sandbox-data.ts';
import { searchPrompt } from './search-prompt.ts';

export class AreaInteract {
  private readonly parts: AreaParts;
  private readonly onTaken: () => void;
  readonly inspect: AreaInspect;
  readonly strip: CarriedStrip;
  /** The camera bag (spec inventory-loot). */
  readonly bag: AreaBag;
  private list: Hotspot[] = [];
  private listRoom = '';
  private listTaken = -1;
  private hotspot: Hotspot | null = null;
  private readonly carried: CarriedEntry[] = [];
  /** A prompt word for a hotspot other than its kind's (spec standoff: the armed door reads OPEN). */
  promptLabel: (id: string) => string | null = () => null;
  /** E on a hotspot handled elsewhere first (spec farmhouse-v2: the panel's breaker); true when it was. */
  beforeUse: (h: Hotspot) => boolean = () => false;
  /** A switch hotspot (`light`) was used, accepted or refused (spec farmhouse-v2: its sound or NO POWER). */
  onSwitch: (h: Hotspot, accepted: boolean) => void = () => {};
  /** The fuse waiting for its slot (1-9) in the panel close-up (spec farmhouse-v2 Req 4.2). */
  private slotFor: { itemId: string; hotspot: Hotspot } | null = null;

  constructor(scene: Phaser.Scene, parts: AreaParts, theme: Theme, onTaken: () => void) {
    this.parts = parts;
    this.onTaken = onTaken;
    this.inspect = new AreaInspect(scene, parts.camcorder.world, theme, parts.setup.explore, (hidden) => parts.camcorder.hideOsd(hidden), camcorderConfig.osd.fonts[parts.setup.explore.caption.font]);
    this.strip = new CarriedStrip(scene, parts.camcorder.overlay, theme, parts.setup.explore, camcorderConfig.osd);
    this.bag = new AreaBag(scene, parts, theme);
    this.syncCarried();
  }

  /** A close-up is open: the player doesn't move and presses go to the close-up (Req 8.5). */
  blocking(): boolean {
    return this.inspect.isOpen() || this.bag.isOpen();
  }

  /** One frame: the room's hotspots, the one in reach and its prompt, the strip. */
  frame(dt: number, carriedHeld: boolean, inArea: boolean): void {
    const { player, setup, run, hud } = this.parts;
    const taken = run.state().explore.taken;
    if (player.pose.room !== this.listRoom || taken.length !== this.listTaken) {
      this.listRoom = player.pose.room;
      this.listTaken = taken.length;
      this.list = roomHotspots(setup.area, player.pose.room, taken);
    }
    this.hotspot = inArea && !this.blocking() ? hotspotInReach(this.list, player.pose.x, setup.explore.reachPx) : null;
    const h = this.hotspot;
    if (h) {
      // A container says what searching it costs, until it is searched (spec inventory-loot task 11).
      const searched = run.state().explore.containers[h.id] !== undefined;
      const word = this.promptLabel(h.id) ?? searchPrompt(h, searched, setup.explore.labels) ?? setup.explore.labels[h.kind] ?? '';
      hud.setHotspotPrompt(`${KEY_LABELS.interact} ${word}`, h.bounds[0] + h.bounds[2] / 2, h.bounds[1]);
    }
    else hud.setHotspotPrompt(null, 0, 0);
    this.strip.update(dt, carriedHeld && inArea && !this.bag.isOpen());
    this.bag.frame();
    if (!this.bag.isOpen() && this.bagWasOpen) this.syncCarried();
    this.bagWasOpen = this.bag.isOpen();
  }

  private bagWasOpen = false;

  hotspotInReach(): Hotspot | null {
    return this.hotspot;
  }

  /** Handles a press; true when it was used here (the exits get the rest). */
  press(p: PressAction): boolean {
    // The bag has its own keys while open (area-bag.ts).
    if (this.bag.isOpen() || this.bag.swallowing()) return true;
    if (p === 'bag') {
      this.bag.openWith(null);
      return true;
    }
    if (this.inspect.isOpen()) {
      const pick = this.slotFor;
      if (pick && p.startsWith('item')) this.useItemInSlot(pick, Number(p.slice(4)));
      else if (p === 'interact' || p === 'close') this.closeInspect();
      return true;
    }
    // Fresh at press time: a close-up closed earlier in this frame leaves no stale 'nothing in reach'.
    const { player, setup } = this.parts;
    this.hotspot = hotspotInReach(this.list, player.pose.x, setup.explore.reachPx);
    // A hide spot is held, not pressed (area-hide.ts).
    if (p === 'interact' && this.hotspot?.kind === 'hide') return true;
    if (p === 'interact' && this.hotspot) {
      this.use(this.hotspot);
      return true;
    }
    if (p.startsWith('item')) {
      this.useItem(Number(p.slice(4)));
      return true;
    }
    return false;
  }

  syncCarried(): void {
    this.strip.set(carriedList(this.parts.run.state(), this.parts.ctx.data, this.carried));
  }

  destroy(): void {
    this.bag.destroy();
    this.inspect.destroy();
    this.strip.destroy();
  }

  private use(h: Hotspot): void {
    const { run, player, events, camcorder, hud } = this.parts;
    if (this.beforeUse(h)) return;
    if (h.kind === 'search') {
      this.search(h);
      return;
    }
    const accepted = run.send({ type: 'interact', id: h.id, at: { ...player.pose } });
    if (typeof h.uses['light'] === 'string') this.onSwitch(h, accepted);
    if (!accepted) return;
    events.emit({ type: 'interacted', id: h.id, kind: h.kind });
    const tape = camcorder.view() === 'tape';
    if (h.kind === 'take') {
      this.syncCarried();
      this.onTaken();
      return;
    }
    if (this.openCloseUp(h)) return;
    if (h.inspectText) {
      const t = tape ? (h.inspectText.tape ?? h.inspectText.live) : (h.inspectText.live ?? h.inspectText.tape);
      if (t) {
        this.inspect.openCaption(t);
        return;
      }
    }
    const text = h.caption ? (tape ? (h.caption.tape ?? h.caption.live) : h.caption.live) : null;
    if (text) hud.showCaption(text, h.bounds[0] + h.bounds[2] / 2, h.bounds[1]);
  }

  /**
   * A container (spec inventory-loot): the first time the kit searches it (game minutes, Noise, the loot roll), then the
   * bag opens with it on the right and its caption (the body's text close-up, or its state text) for the view.
   */
  private search(h: Hotspot): void {
    const { run, player, events, camcorder } = this.parts;
    const searched = run.state().explore.containers[h.id] !== undefined;
    if (!searched) {
      if (!run.send({ type: 'search', id: h.id, at: { ...player.pose } })) return;
      events.emit({ type: 'interacted', id: h.id, kind: h.kind });
    }
    const tape = camcorder.view() === 'tape';
    const pick = (t: { live: string | null; tape: string | null } | null): string | null => (t ? (tape ? (t.tape ?? t.live) : (t.live ?? t.tape)) : null);
    this.bag.openWith(h.id, pick(h.inspectText) ?? pick(h.caption) ?? '', searched ? 0 : (h.search?.minutes ?? 0));
  }

  /** Opens the hotspot's close-up for the current view; false when it has none. */
  private openCloseUp(h: Hotspot): boolean {
    const tape = this.parts.camcorder.view() === 'tape';
    const file = h.inspect ? (tape ? (h.inspect.tape ?? h.inspect.live) : (h.inspect.live ?? h.inspect.tape)) : null;
    if (!file) return false;
    this.inspect.open(file);
    return true;
  }

  private closeInspect(): void {
    this.slotFor = null;
    this.inspect.close();
  }

  /** The fuse into slot n of the panel: the kit decides; a refusal keeps the fuse and says nothing happens. */
  private useItemInSlot(pick: { itemId: string; hotspot: Hotspot }, slot: number): void {
    const { run, player, events, hud, setup } = this.parts;
    this.closeInspect();
    const h = pick.hotspot;
    if (run.send({ type: 'useItem', itemId: pick.itemId, on: h.id, at: { ...player.pose }, slot })) {
      events.emit({ type: 'itemUsed', item: pick.itemId, on: h.id });
      this.syncCarried();
      return;
    }
    hud.showCaption(setup.explore.labels['cantUse'] ?? '', h.bounds[0] + h.bounds[2] / 2, h.bounds[1]);
  }

  private useItem(n: number): void {
    const { run, player, events, hud, setup } = this.parts;
    const entry = this.strip.itemAt(n);
    if (!entry) return;
    const h = this.hotspot;
    // The spare fuse at the panel: the close-up opens and asks which fuse (spec farmhouse-v2 Req 4.2).
    const power = areaPower(setup.area);
    if (h && power && h.id === power.panel && entry.itemId === power.fuse.item) {
      this.openCloseUp(h);
      this.slotFor = { itemId: entry.itemId, hotspot: h };
      hud.showCaption(setup.explore.labels['whichFuse'] ?? '', h.bounds[0] + h.bounds[2] / 2, h.bounds[1]);
      return;
    }
    const ok = h
      ? run.send({ type: 'useItem', itemId: entry.itemId, on: h.id, at: { ...player.pose } })
      : run.send({ type: 'useItem', itemId: entry.itemId });
    if (ok) {
      events.emit({ type: 'itemUsed', item: entry.itemId, on: h?.id ?? null });
      this.syncCarried();
      return;
    }
    const head = (setup.map.rooms.get(player.pose.room)?.floor ?? 0) + (setup.player.figure[1] ?? 0);
    hud.showCaption(setup.explore.labels['cantUse'] ?? '', player.pose.x, head);
  }
}
