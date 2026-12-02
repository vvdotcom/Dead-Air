// The page shell: layout, the current run, dispatch, and mounting the panel of the current slot.
import {
  dispatch as kitDispatch,
  exportRun,
  replayFile,
  type LogEntry,
  type RunFile,
  fileOfRole,
  formatClock,
  newRun,
  preview as kitPreview,
  type Command,
  type CommandOf,
  type DataError,
  type Manifest,
  type Preview,
  type Role,
  type Run,
  type RunContext,
} from 'horror-kit';
import { DebugPanel } from '../debug/debug-panel.ts';
import { renderDataErrors } from './data-error.ts';
import { h } from './dom.ts';
import type { DispatchResult, Panel, PanelCtx } from './panel.ts';
import { PanelRegistry, type Slot } from './registry.ts';
import { TickLoop } from './tick-loop.ts';

export interface ShellInit {
  root: HTMLElement;
  manifest: Manifest;
  dataHash: string;
}

interface Mounted {
  slot: Slot;
  panel: Panel;
}

export class Shell {
  readonly registry = new PanelRegistry<Panel>();
  run: Run | null = null;
  ctx: RunContext | null = null;
  errors: DataError[] = [];
  readonly dataHash: string;
  private readonly manifest: Manifest;
  private readonly header: HTMLElement;
  private readonly phaseEl: HTMLElement;
  private readonly overlayEl: HTMLElement;
  private readonly debug: DebugPanel;
  private mounted: Mounted | null = null;
  private overlay: Mounted | null = null;
  private readonly listeners: (() => void)[] = [];
  readonly ticks: TickLoop = new TickLoop({
    state: () => this.run?.state ?? null,
    tick: (steps, record, light, at) => {
      const cmd: CommandOf<'tick'> = { type: 'tick', steps };
      if (record) cmd.record = true;
      if (light) cmd.light = true;
      if (at) cmd.at = { ...at };
      this.dispatch(cmd);
    },
  });

  constructor(init: ShellInit) {
    this.manifest = init.manifest;
    this.dataHash = init.dataHash;
    this.header = h('header', { id: 'header' });
    this.phaseEl = h('main', { id: 'phase' });
    this.overlayEl = h('div', { id: 'overlay', hidden: true });
    const debugEl = h('aside', { id: 'debug' });
    init.root.replaceChildren(this.header, h('div', { id: 'phase-wrap' }, this.phaseEl, this.overlayEl), debugEl);
    this.debug = new DebugPanel(debugEl, this);
  }

  showErrors(errors: DataError[]): void {
    this.errors = errors;
    this.run = null;
    this.ctx = null;
    this.render();
  }

  start(ctx: RunContext, seed: number): void {
    this.ctx = ctx;
    this.errors = [];
    this.run = newRun(seed, ctx);
    this.render();
  }

  restart(seed: number): void {
    if (!this.ctx) return;
    this.unmountAll();
    this.ticks.setSpeed(0);
    this.debug.reset();
    this.run = newRun(seed, this.ctx);
    this.render();
  }

  dispatch(cmd: Command): DispatchResult {
    if (!this.run || !this.ctx) return { accepted: false, reason: 'no run' };
    const before = this.run.log.length;
    try {
      this.run = kitDispatch(this.run, cmd, this.ctx);
    } catch (err) {
      console.error('kit dispatch failed', cmd, err);
      return { accepted: false, reason: err instanceof Error ? err.message : String(err) };
    }
    const added = this.run.log.slice(before);
    const accepted = added[0]?.kind === 'input';
    this.render();
    return { accepted, reason: accepted ? null : (added[0]?.numbers['reason'] as string | undefined) ?? null };
  }

  exportRun(): RunFile | null {
    return this.run ? exportRun(this.run, this.dataHash) : null;
  }

  /** Replays an exported file on the page's data (for checking an export). */
  replay(file: unknown): { log: LogEntry[]; warnings: string[] } | { error: string } {
    if (!this.ctx) return { error: 'no run context' };
    const result = replayFile(this.ctx, file, this.dataHash);
    return 'error' in result ? result : { log: result.log, warnings: result.warnings };
  }

  preview(cmd: Command): Preview {
    if (!this.run || !this.ctx) return { accepted: false, reason: 'no run', rng: false, delta: {}, entries: [] };
    return kitPreview(this.run.state, cmd, this.ctx);
  }

  register(panel: Panel): void {
    const replaced = this.registry.register(panel);
    if (replaced !== null && this.run) {
      this.dispatch({ type: 'note', text: `panel for slot ${panel.slot}: ${replaced} replaced by ${panel.id}` });
    } else if (this.run) {
      this.render();
    }
  }

  onRender(fn: () => void): void {
    this.listeners.push(fn);
  }

  clock(): string | null {
    const s = this.run?.state;
    return s && this.ctx && s.clockSec !== null ? formatClock(this.ctx.data.game, s.clockSec) : null;
  }

  fileOf(role: Role): string {
    return fileOfRole(this.manifest, role);
  }

  /** `economy#/shop/cassette` -> `economy.json#/shop/cassette`. */
  srcText(src: readonly string[]): string {
    return src.map((s) => s.replace(/^([a-z-]+)#/, (_m, role: string) => `${this.fileOf(role as Role)}#`)).join(' ');
  }

  panelCtx(): PanelCtx {
    const ctx = this.ctx;
    if (!ctx) throw new Error('no run context');
    return {
      getState: () => {
        if (!this.run) throw new Error('no run');
        return this.run.state;
      },
      dispatch: (cmd) => this.dispatch(cmd),
      preview: (cmd) => this.preview(cmd),
      data: ctx.data,
      fileOf: (role) => this.fileOf(role),
      note: (text) => void this.dispatch({ type: 'note', text }),
      setLivePose: (pose) => {
        this.ticks.pose = pose ? { ...pose } : null;
      },
      liveFlags: () => ({ record: this.ticks.recordHeld, light: this.ticks.lightOn }),
    };
  }

  render(): void {
    this.ticks.observe(this.run?.state ?? null);
    this.renderHeader();
    if (!this.run || !this.ctx) {
      this.unmountAll();
      renderDataErrors(this.phaseEl, this.errors);
    } else {
      const state = this.run.state;
      this.mounted = this.ensure(this.mounted, state.phase, this.phaseEl);
      this.mounted?.panel.render(state);
      if (state.pendingStandoff || state.fight) {
        this.overlayEl.hidden = false;
        this.overlay = this.ensure(this.overlay, state.pendingStandoff ? 'standoff' : 'fight', this.overlayEl);
        this.overlay?.panel.render(state);
      } else {
        this.overlay?.panel.unmount();
        this.overlay = null;
        this.overlayEl.hidden = true;
        this.overlayEl.replaceChildren();
      }
    }
    this.debug.render();
    for (const fn of this.listeners) fn();
  }

  private ensure(current: Mounted | null, slot: Slot, el: HTMLElement): Mounted | null {
    const panel = this.registry.get(slot);
    if (current && current.slot === slot && current.panel === panel) return current;
    current?.panel.unmount();
    el.replaceChildren();
    if (!panel) {
      el.append(h('div', { class: 'card missing' }, `no panel registered for slot "${slot}"`));
      return null;
    }
    const container = h('div', { class: 'panel', 'data-slot': slot, 'data-panel': panel.id });
    el.append(container);
    panel.mount(container, this.panelCtx());
    return { slot, panel };
  }

  private unmountAll(): void {
    this.mounted?.panel.unmount();
    this.overlay?.panel.unmount();
    this.mounted = null;
    this.overlay = null;
    this.phaseEl.replaceChildren();
    this.overlayEl.replaceChildren();
    this.overlayEl.hidden = true;
  }

  private renderHeader(): void {
    const s = this.run?.state;
    const text = s
      ? `NIGHT STRINGER playtest · night ${s.night} of ${this.ctx?.data.game.nights ?? '?'} · ${s.phase.toUpperCase()} · ${this.clock() ?? '--:--'} · seed ${s.seed}`
      : 'NIGHT STRINGER playtest · data errors';
    this.header.replaceChildren(h('span', { id: 'header-text' }, text));
  }
}
