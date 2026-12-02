// The panel contract (Req 14.1). Later specs register a panel for a slot to replace the stub.
import type { Command, KitData, Pose, Preview, Role, RunState } from 'horror-kit';
import type { Slot } from './registry.ts';

export interface DispatchResult {
  accepted: boolean;
  reason: string | null;
}

export interface PanelCtx {
  getState(): RunState;
  dispatch(cmd: Command): DispatchResult;
  preview(cmd: Command): Preview;
  data: KitData;
  /** The data file name of a role, for showing sources. */
  fileOf(role: Role): string;
  /** Writes an info line to the log through a `note` Command, so replay stays exact. */
  note(text: string): void;
  /** The pose live ticks carry in the Area (the area panel's; null for none). */
  setLivePose(pose: Pose | null): void;
  /** The debug panel's REC held and light on toggles (for a manual step). */
  liveFlags(): { record: boolean; light: boolean };
}

export interface Panel {
  slot: Slot;
  id: string;
  mount(container: HTMLElement, ctx: PanelCtx): void;
  render(state: RunState): void;
  unmount(): void;
}
