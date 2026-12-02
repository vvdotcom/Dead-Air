// Area events (exploration Req 10, D13): a small typed emitter. Per-area glue in src/areas/ (rows 5, 6, 10) subscribes
// with `on` and never edits the Area scene. The test hook reads the counts.
import { AREA_EVENT_TYPES, type AreaEvent, type AreaEventOf, type AreaEventType } from 'horror-kit';

type Listener<T extends AreaEventType> = (e: AreaEventOf<T>) => void;

export class AreaEvents {
  private readonly listeners = new Map<AreaEventType, Listener<AreaEventType>[]>();
  private readonly counts: Record<string, number> = Object.fromEntries(AREA_EVENT_TYPES.map((t) => [t, 0]));

  /** Subscribes; returns the remover. */
  on<T extends AreaEventType>(type: T, cb: Listener<T>): () => void {
    const list = this.listeners.get(type) ?? [];
    list.push(cb as unknown as Listener<AreaEventType>);
    this.listeners.set(type, list);
    return () => {
      const i = list.indexOf(cb as unknown as Listener<AreaEventType>);
      if (i >= 0) list.splice(i, 1);
    };
  }

  emit(e: AreaEvent): void {
    this.counts[e.type] = (this.counts[e.type] ?? 0) + 1;
    for (const cb of this.listeners.get(e.type) ?? []) cb(e);
  }

  /** How many of each type were emitted (test hook). */
  countsView(): Record<string, number> {
    return { ...this.counts };
  }

  clear(): void {
    this.listeners.clear();
  }
}

/** The scene's emitter, for per-area glue (null while no Area scene runs). */
let current: AreaEvents | null = null;

export function areaEvents(): AreaEvents | null {
  return current;
}

export function setAreaEvents(events: AreaEvents | null): void {
  current = events;
}
