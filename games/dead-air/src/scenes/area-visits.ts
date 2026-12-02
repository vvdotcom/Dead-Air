// Lesser horrors in the Area scene (spec standoff, Req 6, 8.1; design D12-D15).
// - The knock: entering the room of an interactable with `standoff` + `knock` from any room but `knock.outside`
//   plays the knock and shows its caption, and arms the door (each entry, until it is opened, while its standoff isn't
//   over tonight). The armed door reads OPEN; using it, or stepping into the outside room, sends `triggerLesser` with
//   `where` = the interactable.
// - The van visit: in the van, when the kit's `vanVisitDue` names a horror, send `vanVisit`.
// - The hand-over: whenever the run has an open standoff, the Area sleeps and the Standoff scene runs over it with the
//   same run; on wake the Area forgets the keys held meanwhile.
import Phaser from 'phaser';
import { standoffBlocked, vanVisitDue, type Interactable, type KnockData } from 'horror-kit';
import { horrorGone } from './tower.ts';
import { playSfx } from '../stage/sfx.ts';
import type { AreaParts } from './area.ts';
import { STANDOFF_SCENE, type StandoffInit } from './standoff.ts';
import { FIGHT_SCENE } from './fight.ts';
import { SALE_SCENE } from './sale.ts';

const SALE_PHASES = new Set(['sell', 'dawn', 'ended']);

interface Door {
  it: Interactable & { standoff: string; knock: KnockData };
  room: string;
}

export class AreaVisits {
  private readonly scene: Phaser.Scene;
  private readonly parts: AreaParts;
  private readonly onWake: () => void;
  private readonly removers: (() => void)[] = [];
  private readonly doors: Door[] = [];
  private readonly armed = new Set<string>();
  private open = false;
  /** Knocks so far (for the hook). */
  knocks = 0;

  /** `onWake` refreshes the Area (screen, carried strip, OSD) and clears its press queue. */
  constructor(scene: Phaser.Scene, parts: AreaParts, onWake: () => void) {
    this.scene = scene;
    this.parts = parts;
    this.onWake = onWake;
    for (const it of parts.setup.area.interactables ?? []) {
      if (typeof it.standoff === 'string' && it.knock && typeof it['room'] === 'string') this.doors.push({ it: it as Door['it'], room: it['room'] });
    }
    this.removers.push(parts.events.on('roomEntered', (e) => this.entered(e.room, e.from)));
    this.removers.push(parts.events.on('interacted', (e) => this.used(e.id)));
    const wake = (): void => this.woke();
    scene.events.on(Phaser.Scenes.Events.WAKE, wake);
    this.removers.push(() => scene.events.off(Phaser.Scenes.Events.WAKE, wake));
  }

  /** The Area is asleep under a standoff. */
  sleeping(): boolean {
    return this.open;
  }

  /** The armed door's prompt word (`explore.labels.door`), or null. */
  promptLabel(id: string): string | null {
    return this.armed.has(id) ? (this.parts.setup.explore.labels['door'] ?? null) : null;
  }

  armedDoors(): string[] {
    return [...this.armed];
  }

  /** Once per frame: the van visit, then the hand-over when the run opened a standoff (any source). */
  update(): void {
    const { run } = this.parts;
    if (this.open) return;
    if (run.state().phase === 'van' && vanVisitDue(run.state(), run.ctx.data) !== null) run.send({ type: 'vanVisit' });
    // Spec slice-check Req 1.3: the night is over (Enter in the van, 06:00, the last deadline): the Sale scene runs
    // over the sleeping Area and doesn't wake it (the dawn card rewinds the tape instead).
    if (SALE_PHASES.has(run.state().phase) && !run.state().fight && !run.state().pendingStandoff) {
      this.open = true;
      this.armed.clear();
      this.scene.scene.launch(SALE_SCENE, { run, from: this.scene.sys.settings.key });
      this.scene.scene.sleep();
      return;
    }
    this.darkEnd();
    // Spec combat: a fight opened (the door, the van, the dark end): the Fight scene runs over the sleeping Area.
    const fight = run.state().fight;
    if (fight) {
      this.open = true;
      this.armed.clear();
      this.parts.events.emit({ type: 'standoffOpened', entity: fight.entityId, where: fight.where });
      this.scene.scene.launch(FIGHT_SCENE, { run, from: this.scene.sys.settings.key });
      this.scene.scene.sleep();
      return;
    }
    const s = run.state().pendingStandoff;
    if (!s) return;
    this.open = true;
    this.armed.clear();
    this.parts.events.emit({ type: 'standoffOpened', entity: s.entityId, where: s.where });
    const init: StandoffInit = { run, from: this.scene.sys.settings.key };
    // Context7 (scenes skill, 4.2.1): launch runs the scene in parallel; sleep stops update and render, keeps state.
    this.scene.scene.launch(STANDOFF_SCENE, init);
    this.scene.scene.sleep();
  }

  /**
   * The main horror waits at a room's dark end (spec farmhouse-v2 `end`, the tunnel): walking to the end of the walk
   * opens the fight there (spec combat B.11), once per visit to the room.
   */
  private darkEnd(): void {
    const { run, player, setup } = this.parts;
    if (run.state().phase !== 'area') return;
    const room = player.pose.room;
    if (room !== this.endRoom) {
      this.endRoom = room;
      this.endFired = false;
    }
    if (this.endFired) return;
    const def = setup.area.rooms?.find((r) => r.id === room) as { end?: { from: number }; walk?: number[] } | undefined;
    const main = setup.area.main;
    if (!def?.end || !main) return;
    // The very end of the walk: you have to walk all the way into the dark.
    const reachEnd = (def.walk?.[1] ?? def.end.from) - Math.ceil((setup.player.figure[2] ?? 0) / 2) - 4;
    if (player.pose.x < reachEnd) return;
    this.endFired = true;
    run.send({ type: 'startFight', entityId: main, where: `${room}-end` });
  }

  /** The placed horror is gone (spec tower): dead, captured or freed. */
  gone(entity: string): boolean {
    return horrorGone(this.parts.run.state(), entity);
  }

  /** Spec tower: the fight with a placed horror opens in its room (or its `fight.where`), after its scare (area-roamers). */
  openEncounter(entity: string, where: string): void {
    const { run } = this.parts;
    if (run.state().phase !== 'area' || run.state().fight) return;
    run.send({ type: 'startFight', entityId: entity, where });
  }

  private endRoom = '';
  private endFired = false;

  destroy(): void {
    for (const r of this.removers) r();
    this.removers.length = 0;
  }

  private canMeet(door: Door): boolean {
    return standoffBlocked(this.parts.run.state(), door.it.standoff, this.parts.run.ctx) === null;
  }

  private entered(room: string, from: string | null): void {
    for (const door of this.doors) {
      if (!this.canMeet(door)) continue;
      // Stepping outside while they knock opens it at the door.
      if (room === door.it.knock.outside && this.armed.has(door.it.id)) {
        this.trigger(door);
        return;
      }
      if (room === door.room && from !== null && from !== door.it.knock.outside) this.knock(door);
    }
  }

  private knock(door: Door): void {
    this.armed.add(door.it.id);
    this.knocks++;
    playSfx(this.scene, door.it.knock.sfx);
    const [x = 0, y = 0, w = 0] = door.it.rect ?? [];
    this.parts.hud.showCaption(door.it.knock.caption, x + w / 2, y);
  }

  private used(id: string): void {
    const door = this.doors.find((d) => d.it.id === id);
    if (door && this.armed.has(id) && this.canMeet(door)) this.trigger(door);
  }

  private trigger(door: Door): void {
    this.armed.delete(door.it.id);
    this.parts.run.send({ type: 'triggerLesser', entityId: door.it.standoff, where: door.it.id });
  }

  private woke(): void {
    this.open = false;
    // Keys pressed or released while the Area slept never reached it (design D15).
    this.scene.input.keyboard?.resetKeys();
    const last = this.parts.run.state().lesser.last;
    if (last) this.parts.events.emit({ type: 'standoffEnded', entity: last.entityId, outcome: last.outcome });
    this.onWake();
  }
}
